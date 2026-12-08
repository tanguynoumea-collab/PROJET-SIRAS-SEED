// Contrôle avant/après de la migration (D-08, MIGR-02) : comptes, masses, parité avec le cache d'Excel,
// fidélité au plan, écarts de restant expliqués. Pur : les tables relues sont fournies par l'appelant.
import { LIGNES_MIN, SPEC_V2, colonnesSaisie, tableV2 } from '../modele/colonnesV2';
import type { Classeur } from '../modele/types';
import { cleIdentifiant, indexerParIdentifiant } from '../stock/identifiant';
import {
  arrondir3,
  calculerRestantV2,
  calculerStatutV2,
  dernierTest,
  grainesDisponibles,
  type MouvementPourStock,
  type TestPourDernier,
} from '../stock/statut';
import type { CelluleEnErreur, LigneLue, TableLue, ValeurLue } from '../xlsx/tables';
import { restantV1 } from './lots';
import { cleNumero } from './mouvements';
import type { PlanV2 } from './planV2';
import type { CategorieMasse, RaisonEcart, SuiviMigration } from './types';

export interface EcartParite {
  identifiant: string;
  colonne: string;
  ts: string | number | null;
  excel: string | number | boolean | null;
}

export interface EcartPlan {
  table: string;
  ligne: number;
  entete: string;
  plan: string | number | null;
  fichier: string | number | boolean | null;
}

export interface EcartLot {
  identifiant: string;
  ligneV1: number;
  numeroLot: string;
  espece: string | null;
  restantV1: number | null;
  restantV2: number | null;
  raisons: RaisonEcart[];
  explique: boolean;
}

export interface RapportControle {
  comptes: {
    lotsV1: number;
    lotsV2: number;
    lotsPlan: number;
    sortiesV1: number;
    mouvementsV2: number;
    mouvementsAttendus: number;
    testsV2: number;
    preformatees: Record<string, number>;
  };
  masses: {
    trieeV1Totale: number;
    trieeV2Totale: number;
    difference: number;
    expliquee: number;
    residu: number;
  };
  parite: EcartParite[];
  ecartsPlan: EcartPlan[];
  ecartsLots: EcartLot[];
  parEspece: {
    espece: string;
    restantV1: number;
    restantV2: number;
    ecart: number;
    lotsEnEcart: number;
  }[];
  categories: {
    categorie: CategorieMasse;
    lots: number;
    ajustements: number;
    sommeAjustementsG: number;
    action: string;
  }[];
  erreursCache: CelluleEnErreur[];
  verdict: { ok: boolean; motifs: string[] };
}

export const CATEGORIES_MASSE: readonly CategorieMasse[] = [
  'vide',
  'zero_avec_origine',
  'entame',
  'origine_inferieure',
  'origine_egale',
  'sans_origine',
  'zero_sans_origine',
  'negative',
];

export const ACTIONS_CATEGORIE: Record<CategorieMasse, string> = {
  zero_avec_origine:
    "masse triée = masse d'origine ; ajustement de reprise = origine ; restant inchangé (0)",
  entame: 'masse triée = origine ; ajustement = origine − masse v1',
  origine_inferieure: 'masse actuelle gardée, sans ajustement (D-10)',
  origine_egale: 'masse actuelle gardée',
  sans_origine: 'masse actuelle gardée',
  zero_sans_origine: 'masse inconnue (vide) sauf clôture lue ou décision',
  vide: "masse d'origine reprise si présente",
  negative: 'masse gardée, signalée',
};

const norm = (v: ValeurLue | undefined): string | number | boolean | null =>
  v === undefined || v === '' ? null : v;

const memeValeur = (
  a: string | number | boolean | null,
  b: string | number | boolean | null,
): boolean => {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') {
    return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  }
  return false;
};

const entete = (table: string, cle: string): string => {
  const c = tableV2(table).colonnes.find((x) => x.cle === cle);
  if (c === undefined) throw new Error(`Colonne ${table}.${cle} absente de la spécification v2.`);
  return c.entete;
};
const texte = (v: ValeurLue | undefined): string | null => (typeof v === 'string' ? v : null);
const nombre = (v: ValeurLue | undefined): number | null => (typeof v === 'number' ? v : null);

interface TestLu extends TestPourDernier {
  gpg: number | null;
  taux: number | null;
}

export function controlerV2(entree: {
  classeurV1: Classeur;
  plan: PlanV2;
  tables: Map<string, TableLue>;
  erreursCache: CelluleEnErreur[];
}): RapportControle {
  const { classeurV1, plan, tables, erreursCache } = entree;
  const suivi = plan.suivi as SuiviMigration;
  const motifs: string[] = [];
  const lignesDe = (nom: string): LigneLue[] => tables.get(nom)?.lignes ?? [];

  const stock = lignesDe('TabStock');
  const mouvements = lignesDe('TabMouvements');
  const tests = lignesDe('TabTests');

  const E = {
    id: entete('TabStock', 'identifiant'),
    brute: entete('TabStock', 'masseBrute'),
    triee: entete('TabStock', 'masseTriee'),
    cloture: entete('TabStock', 'cloture'),
    clotureAnnulee: entete('TabStock', 'clotureAnnulee'),
    restant: entete('TabStock', 'restantTrie'),
    statut: entete('TabStock', 'statut'),
    dernierComptage: entete('TabStock', 'dernierComptage'),
    gpg: entete('TabStock', 'grainesParGramme'),
    dernierGerm: entete('TabStock', 'dernierTestGermination'),
    taux: entete('TabStock', 'tauxGermination'),
    disponibles: entete('TabStock', 'grainesDisponibles'),
    mId: entete('TabMouvements', 'identifiant'),
    mPorteSur: entete('TabMouvements', 'porteSur'),
    mMasse: entete('TabMouvements', 'masse'),
    tId: entete('TabTests', 'identifiant'),
    tDate: entete('TabTests', 'date'),
    tType: entete('TabTests', 'type'),
    tGpg: entete('TabTests', 'grainesParGramme'),
    tTaux: entete('TabTests', 'tauxGermination'),
  };

  // Comptes.
  const lotsV2 = stock.filter((l) => l.valeurs[E.id] !== null).length;
  const comptes: RapportControle['comptes'] = {
    lotsV1: classeurV1.lots.length,
    lotsV2,
    lotsPlan: plan.tables['TabStock']?.lignes ?? 0,
    sortiesV1: classeurV1.sorties.length,
    mouvementsV2: mouvements.length,
    mouvementsAttendus: classeurV1.sorties.length + (suivi.comptes['ajustements'] ?? 0),
    testsV2: tests.length,
    preformatees: {},
  };
  for (const t of SPEC_V2.tables) {
    if (!t.preformatee) continue;
    const s = tables.get(t.nom)?.schema;
    comptes.preformatees[t.nom] = s === undefined ? 0 : s.derniereLigne - s.premiereLigne + 1;
  }
  const comptesCoherents =
    comptes.lotsV1 === comptes.lotsV2 &&
    comptes.lotsV2 === comptes.lotsPlan &&
    comptes.mouvementsV2 === comptes.mouvementsAttendus &&
    comptes.mouvementsV2 === (plan.tables['TabMouvements']?.lignes ?? -1) &&
    comptes.testsV2 === (plan.tables['TabTests']?.lignes ?? -1);
  if (!comptesCoherents) motifs.push('comptes incohérents entre la source, le plan et le fichier');

  // Lots du fichier par identifiant.
  const stockParId = new Map<string, LigneLue>();
  for (const l of stock) {
    const id = texte(l.valeurs[E.id]);
    if (id !== null) stockParId.set(cleIdentifiant(id), l);
  }

  // Parité avec le cache d'Excel.
  const mouvsPourStock = indexerParIdentifiant<MouvementPourStock>(
    mouvements.map((l) => ({
      identifiant: texte(l.valeurs[E.mId]),
      porteSur: texte(l.valeurs[E.mPorteSur]),
      masseG: nombre(l.valeurs[E.mMasse]),
    })),
  );
  const testsParLot = indexerParIdentifiant<TestLu>(
    tests.map((l) => ({
      identifiant: texte(l.valeurs[E.tId]),
      date: nombre(l.valeurs[E.tDate]),
      type: texte(l.valeurs[E.tType]),
      valeur: null,
      gpg: nombre(l.valeurs[E.tGpg]),
      taux: nombre(l.valeurs[E.tTaux]),
    })),
  );
  const parite: EcartParite[] = [];
  const comparer = (
    id: string,
    colonne: string,
    ts: string | number | null,
    excel: string | number | boolean | null,
  ): void => {
    if (!memeValeur(ts, excel)) parite.push({ identifiant: id, colonne, ts, excel });
  };
  for (const ligne of stock) {
    const id = texte(ligne.valeurs[E.id]);
    if (id === null) continue;
    const cle = cleIdentifiant(id);
    const triee = nombre(ligne.valeurs[E.triee]);
    const restant = calculerRestantV2(triee, mouvsPourStock.get(cle) ?? []);
    const statut = calculerStatutV2({
      masseBruteG: nombre(ligne.valeurs[E.brute]),
      masseTrieeG: triee,
      cloture: texte(ligne.valeurs[E.cloture]),
      clotureAnnulee: norm(ligne.valeurs[E.clotureAnnulee]) as number | string | null,
      restantG: restant,
    });
    const brutsTests = testsParLot.get(cle) ?? [];
    const comptage = dernierTest(
      brutsTests.map((t) => ({ ...t, valeur: t.gpg })),
      'comptage',
    );
    const germination = dernierTest(
      brutsTests.map((t) => ({ ...t, valeur: t.taux })),
      'germination',
    );
    const gpg = comptage === null ? null : comptage.valeur;
    comparer(id, E.restant, restant, norm(ligne.valeurs[E.restant]));
    comparer(id, E.statut, statut, norm(ligne.valeurs[E.statut]));
    comparer(id, E.dernierComptage, comptage?.date ?? null, norm(ligne.valeurs[E.dernierComptage]));
    comparer(id, E.gpg, gpg, norm(ligne.valeurs[E.gpg]));
    comparer(id, E.dernierGerm, germination?.date ?? null, norm(ligne.valeurs[E.dernierGerm]));
    comparer(
      id,
      E.taux,
      germination === null ? null : germination.valeur,
      norm(ligne.valeurs[E.taux]),
    );
    comparer(
      id,
      E.disponibles,
      grainesDisponibles(restant, gpg),
      norm(ligne.valeurs[E.disponibles]),
    );
  }
  if (parite.length > 0) motifs.push(`parité avec Excel : ${parite.length} écart(s)`);

  // Fidélité au plan : chaque valeur de saisie relue égale celle du plan.
  const ecartsPlan: EcartPlan[] = [];
  for (const t of SPEC_V2.tables) {
    const donnees = plan.tables[t.nom];
    if (donnees === undefined) continue;
    const lues = tables.get(t.nom);
    if (lues === undefined) {
      ecartsPlan.push({
        table: t.nom,
        ligne: 0,
        entete: '(tableau)',
        plan: donnees.lignes,
        fichier: null,
      });
      continue;
    }
    if (lues.lignes.length !== donnees.lignes) {
      ecartsPlan.push({
        table: t.nom,
        ligne: 0,
        entete: '(nombre de lignes)',
        plan: donnees.lignes,
        fichier: lues.lignes.length,
      });
    }
    const n = Math.min(lues.lignes.length, donnees.lignes);
    for (const c of colonnesSaisie(t)) {
      const valeursPlan = donnees.colonnes[c.entete] ?? [];
      for (let i = 0; i < n; i++) {
        const ligneLue = lues.lignes[i]!;
        const p = valeursPlan[i] === undefined || valeursPlan[i] === '' ? null : valeursPlan[i]!;
        const f = norm(ligneLue.valeurs[c.entete]);
        if (!memeValeur(p, f)) {
          ecartsPlan.push({
            table: t.nom,
            ligne: ligneLue.ligne,
            entete: c.entete,
            plan: p,
            fichier: f,
          });
        }
      }
    }
  }
  if (ecartsPlan.length > 0) motifs.push(`fidélité au plan : ${ecartsPlan.length} écart(s)`);

  // Préformatage.
  for (const nom of Object.keys(LIGNES_MIN) as (keyof typeof LIGNES_MIN)[]) {
    const n = comptes.preformatees[nom] ?? 0;
    if (n < LIGNES_MIN[nom]) {
      motifs.push(
        `préformatage insuffisant : ${nom} a ${n} lignes, ${LIGNES_MIN[nom]} sont exigées`,
      );
    }
  }

  // Restant par lot : v1 (sémantique de l'ancienne colonne) et v2 (cache du fichier).
  const sortiesParNumero = new Map<string, { poidsFourniG: number | null }[]>();
  for (const s of classeurV1.sorties) {
    const cle = cleNumero(s.numeroLot);
    const g = sortiesParNumero.get(cle);
    if (g) g.push(s);
    else sortiesParNumero.set(cle, [s]);
  }
  const lotV1ParLigne = new Map(classeurV1.lots.map((l) => [l.ligne, l] as const));
  const ecartsLots: EcartLot[] = [];
  const especes = new Map<string, { restantV1: number; restantV2: number; lotsEnEcart: number }>();
  let trieeV1Totale = 0;
  let trieeV2Totale = 0;
  let expliquee = 0;
  for (const s of suivi.lots) {
    const lotV1 = lotV1ParLigne.get(s.ligneV1);
    const masseV1 = lotV1 === undefined ? null : lotV1.masseTrieeG;
    const fichier = stockParId.get(cleIdentifiant(s.identifiant));
    const masseV2Fichier = fichier === undefined ? null : nombre(fichier.valeurs[E.triee]);
    const restantV2 = fichier === undefined ? null : nombre(fichier.valeurs[E.restant]);
    const rV1 = restantV1(masseV1, sortiesParNumero.get(cleNumero(s.numeroLot)) ?? []);
    if (masseV1 !== null) trieeV1Totale += masseV1;
    if (masseV2Fichier !== null) trieeV2Totale += masseV2Fichier;
    // Explication issue du plan (suivi) : écart attendu entre masse v1 et masse v2 décidée.
    if (s.masseTrieeV1 !== null && s.masseTrieeV2 !== null)
      expliquee += s.masseTrieeV2 - s.masseTrieeV1;
    else if (s.masseTrieeV1 === null && s.masseTrieeV2 !== null) expliquee += s.masseTrieeV2;
    else if (s.masseTrieeV1 !== null && s.masseTrieeV2 === null) expliquee -= s.masseTrieeV1;

    const especeCle = s.espece ?? '(sans espèce)';
    const agr = especes.get(especeCle) ?? { restantV1: 0, restantV2: 0, lotsEnEcart: 0 };
    if (rV1 !== null) agr.restantV1 += rV1;
    if (restantV2 !== null) agr.restantV2 += restantV2;
    const ecart =
      !(rV1 === null && restantV2 === null) &&
      (rV1 === null || restantV2 === null || arrondir3(restantV2 - rV1) !== 0);
    if (ecart) {
      agr.lotsEnEcart += 1;
      ecartsLots.push({
        identifiant: s.identifiant,
        ligneV1: s.ligneV1,
        numeroLot: s.numeroLot,
        espece: s.espece,
        restantV1: rV1,
        restantV2,
        raisons: [...s.raisonsEcart],
        explique: s.raisonsEcart.length > 0,
      });
    }
    especes.set(especeCle, agr);
  }
  const nonExpliques = ecartsLots.filter((e) => !e.explique);
  if (nonExpliques.length > 0) {
    motifs.push(`écart de restant non expliqué : ${nonExpliques.length} lot(s)`);
  }

  const masses = {
    trieeV1Totale: arrondir3(trieeV1Totale),
    trieeV2Totale: arrondir3(trieeV2Totale),
    difference: arrondir3(trieeV2Totale - trieeV1Totale),
    expliquee: arrondir3(expliquee),
    residu: 0,
  };
  masses.residu = arrondir3(masses.difference - masses.expliquee);
  if (masses.residu !== 0) {
    motifs.push(`masse triée totale : résidu non expliqué de ${masses.residu} g`);
  }
  if (erreursCache.length > 0) {
    motifs.push(`cellules en erreur dans le fichier : ${erreursCache.length}`);
  }

  const parEspece = [...especes.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([espece, v]) => ({
      espece,
      restantV1: arrondir3(v.restantV1),
      restantV2: arrondir3(v.restantV2),
      ecart: arrondir3(v.restantV2 - v.restantV1),
      lotsEnEcart: v.lotsEnEcart,
    }));

  const categories = CATEGORIES_MASSE.map((categorie) => {
    const lots = suivi.lots.filter((l) => l.categorieMasse === categorie);
    const avecAjustement = lots.filter((l) => l.ajustementG !== null);
    return {
      categorie,
      lots: lots.length,
      ajustements: avecAjustement.length,
      sommeAjustementsG: arrondir3(avecAjustement.reduce((n, l) => n + (l.ajustementG ?? 0), 0)),
      action: ACTIONS_CATEGORIE[categorie],
    };
  });

  return {
    comptes,
    masses,
    parite,
    ecartsPlan,
    ecartsLots,
    parEspece,
    categories,
    erreursCache,
    verdict: { ok: motifs.length === 0, motifs },
  };
}
