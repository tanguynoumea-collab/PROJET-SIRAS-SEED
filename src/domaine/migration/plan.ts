// Assemblage du plan de migration v2 (D-02, D-07, D-09 à D-15, D-18, D-19, D-21).
// Pur et déterministe : aucune horloge, aucun chemin, aucun hasard.
import { createHash } from 'node:crypto';
import { LIGNES_MIN, SPEC_V2, colonnesSaisie, tableV2 } from '../modele/colonnesV2';
import { instructionsV2 } from '../modele/instructionsV2';
import type { Classeur } from '../modele/types';
import { cleIdentifiant, indexerParIdentifiant } from '../stock/identifiant';
import { arrondir3, calculerRestantV2 } from '../stock/statut';
import { TYPES_MOUVEMENT, type Cloture, type MotifCloture } from '../stock/valeursV2';
import type { Decisions } from './decisions';
import { testsDuLot } from './essais';
import { construireListes } from './listes';
import { attribuerIdentifiants, transformerLot, type LotTransforme } from './lots';
import { MARQUEUR_MIGRATION_V2 } from './marqueur';
import { cleNumero, ligneAjustementReprise, rattacherSorties } from './mouvements';
import { canonique, verifierPlanContreSpec, type PlanV2 } from './planV2';
import {
  ErreurMigration,
  ORDRE_ANOMALIES_V2,
  lire,
  type AnomalieV2,
  type CategorieMasse,
  type LigneTable,
  type RaisonEcart,
  type SuiviLieu,
  type SuiviMigration,
} from './types';

export { ErreurMigration } from './types';

type Donnees = PlanV2['tables'][string];

const CATEGORIES_MASSE: readonly CategorieMasse[] = [
  'vide',
  'zero_avec_origine',
  'entame',
  'origine_inferieure',
  'origine_egale',
  'sans_origine',
  'zero_sans_origine',
  'negative',
];

const MOTIFS_FRAGMENT = [
  'masse_origine',
  'sorties_anterieures',
  'nombre_sacs',
  'lieu_stockage',
  'ancien_numero',
  'test_germination',
  'comptage',
  'cloture',
] as const;

const MARGE = { TabStock: 1000, TabTests: 1000, TabMouvements: 2000 } as const;

function inapplicable(ligne: number, numero: string): ErreurMigration {
  return new ErreurMigration(
    'decision_inapplicable',
    `Décision inapplicable : la ligne ${ligne} ne porte pas le numéro ${numero}. Le classeur a changé : mettez le fichier de décisions à jour.`,
  );
}

function versDonnees(nom: string, lignes: readonly LigneTable[]): Donnees {
  const colonnes: Donnees['colonnes'] = {};
  for (const c of colonnesSaisie(tableV2(nom)))
    colonnes[c.entete] = lignes.map((l) => l[c.entete] ?? null);
  const marge = MARGE[nom as keyof typeof MARGE];
  const preformatees =
    marge === undefined
      ? Math.max(1, lignes.length)
      : Math.max(
          LIGNES_MIN[nom as keyof typeof LIGNES_MIN],
          Math.ceil((lignes.length + marge) / 1000) * 1000,
        );
  return { lignes: lignes.length, preformatees, colonnes };
}

function comparerAnomalies(a: AnomalieV2, b: AnomalieV2): number {
  const d = ORDRE_ANOMALIES_V2.indexOf(a.categorie) - ORDRE_ANOMALIES_V2.indexOf(b.categorie);
  if (d !== 0) return d;
  if (a.feuilleV1 !== b.feuilleV1) return a.feuilleV1 < b.feuilleV1 ? -1 : 1;
  if (a.ligneV1 !== b.ligneV1) return a.ligneV1 - b.ligneV1;
  if (a.numeroLot !== b.numeroLot) return a.numeroLot < b.numeroLot ? -1 : 1;
  return a.detail < b.detail ? -1 : a.detail > b.detail ? 1 : 0;
}

export function construirePlan(
  classeur: Classeur,
  decisions: Decisions,
  options: { sourceSha256: string },
): PlanV2 {
  // (1) Gardes des décisions : le classeur a-t-il changé depuis qu'elles ont été écrites ?
  for (const d of decisions.massesInconnues) {
    const lot = classeur.lots.find((l) => l.ligne === d.ligneV1);
    if (lot === undefined || lot.numeroLot !== d.numeroLot)
      throw inapplicable(d.ligneV1, d.numeroLot);
  }
  for (const d of decisions.lieux) {
    const present =
      classeur.lots.some((l) => l.lieuCollecte === d.valeurV1) ||
      classeur.listes.sites.includes(d.valeurV1);
    if (!present) {
      throw new ErreurMigration(
        'decision_inapplicable',
        `Décision inapplicable : le lieu « ${d.valeurV1} » n'existe plus dans le classeur. Le classeur a changé : mettez le fichier de décisions à jour.`,
      );
    }
  }

  // (2) Identifiants.
  const attribution = attribuerIdentifiants(classeur.lots, classeur.listes, decisions);
  const identifiants = attribution.identifiants;
  const anomalies: AnomalieV2[] = [...attribution.anomalies];

  // (3) Lots.
  const resoudreNumero = (numero: string): string | null => {
    const trouves = classeur.lots
      .map((l, i) => ({ l, i }))
      .filter((x) => cleNumero(x.l.numeroLot) === cleNumero(numero));
    return trouves.length === 1 ? identifiants[trouves[0]!.i]! : null;
  };
  const lieuxDecides = new Map(
    decisions.lieux.map((d) => [d.valeurV1, { commune: d.commune, site: d.site }] as const),
  );
  const decisionsMasse = new Map(decisions.massesInconnues.map((d) => [d.ligneV1, d] as const));
  const transformes: LotTransforme[] = classeur.lots.map((lot, i) => {
    const dm = decisionsMasse.get(lot.ligne);
    return transformerLot(lot, identifiants[i]!, {
      lieuxStockage: classeur.listes.lieuxStockage,
      lieuxDecides,
      resoudreNumero,
      ...(dm === undefined
        ? {}
        : {
            decisionMasse: {
              masseTrieeG: dm.masseTrieeG,
              cloture: dm.cloture as Cloture | null,
              motif: dm.motif as MotifCloture | null,
            },
          }),
    });
  });
  for (const t of transformes) anomalies.push(...t.anomalies);

  // (4) Sorties.
  const rattachement = rattacherSorties(
    classeur.sorties,
    classeur.lots.map((l, i) => ({ numeroLot: l.numeroLot, identifiant: identifiants[i]! })),
    decisions,
  );
  anomalies.push(...rattachement.anomalies);

  // (5) Ajustements de reprise, après les sorties, dans l'ordre des lots.
  const mouvements: LigneTable[] = [...rattachement.lignes];
  let ajustements = 0;
  let sommeAjustements = 0;
  transformes.forEach((t, i) => {
    const a = t.suivi.ajustementG;
    if (a === null) return;
    mouvements.push(
      ligneAjustementReprise(
        identifiants[i]!,
        classeur.lots[i]!.numeroLot,
        a,
        decisions.dateInventaireSerie,
      ),
    );
    ajustements += 1;
    sommeAjustements += a;
  });

  // (6) Tests.
  const testsLignes: LigneTable[] = [];
  classeur.lots.forEach((lot, i) => {
    const r = testsDuLot(lot, identifiants[i]!, transformes[i]!.fragments);
    testsLignes.push(...r.lignes);
    anomalies.push(...r.anomalies);
  });

  // (7) Listes.
  const stockLignes = transformes.map((t) => t.stock);
  const listes = construireListes(
    classeur,
    transformes.map((t) => ({ commune: t.lieu.commune, site: t.lieu.site })),
    stockLignes,
    lieuxDecides,
  );

  // (8) Tables.
  const tables: Record<string, Donnees> = {
    TabStock: versDonnees('TabStock', stockLignes),
    TabMouvements: versDonnees('TabMouvements', mouvements),
    TabTests: versDonnees('TabTests', testsLignes),
    TabRepriseV1: versDonnees(
      'TabRepriseV1',
      transformes.map((t) => t.reprise),
    ),
    ...listes,
  };

  // (9) Raisons d'écart et restants négatifs.
  const indexLot = new Map(
    transformes.map((t, i) => [cleIdentifiant(identifiants[i]!), t] as const),
  );
  const ajouterRaison = (id: string | null, raison: RaisonEcart): void => {
    if (id === null) return;
    const t = indexLot.get(cleIdentifiant(id));
    if (t !== undefined && !t.suivi.raisonsEcart.includes(raison))
      t.suivi.raisonsEcart.push(raison);
  };
  const lotsParNumero = new Map<string, number[]>();
  classeur.lots.forEach((l, i) => {
    const g = lotsParNumero.get(cleNumero(l.numeroLot));
    if (g) g.push(i);
    else lotsParNumero.set(cleNumero(l.numeroLot), [i]);
  });
  for (const s of classeur.sorties) {
    const g = lotsParNumero.get(cleNumero(s.numeroLot)) ?? [];
    if (g.length > 1) for (const i of g) ajouterRaison(identifiants[i]!, 'sortie_ambigue');
  }
  for (const s of rattachement.suivi) {
    if (s.regle !== 'decision' || s.identifiant === null) continue;
    const t = indexLot.get(cleIdentifiant(s.identifiant));
    if (t !== undefined && cleNumero(t.suivi.numeroLot) !== cleNumero(s.numeroLot)) {
      ajouterRaison(s.identifiant, 'decision_sortie');
    }
  }
  const colMouvement = (cle: string): string =>
    colonnesSaisie(tableV2('TabMouvements')).find((c) => c.cle === cle)!.entete;
  const mouvementsPourStock = mouvements.map((m) => {
    const masse = m[colMouvement('masse')];
    return {
      identifiant: lire(m, 'TabMouvements', 'identifiant') as string | null,
      porteSur: lire(m, 'TabMouvements', 'porteSur') as string | null,
      masseG: typeof masse === 'number' ? masse : null,
    };
  });
  const indexMouvements = indexerParIdentifiant(mouvementsPourStock);
  transformes.forEach((t, i) => {
    const restant = calculerRestantV2(
      t.suivi.masseTrieeV2,
      indexMouvements.get(cleIdentifiant(identifiants[i]!)) ?? [],
    );
    if (restant !== null && restant < 0) {
      anomalies.push({
        categorie: 'restant_negatif',
        feuilleV1: 'Stock',
        ligneV1: t.suivi.ligneV1,
        identifiant: identifiants[i]!,
        numeroLot: t.suivi.numeroLot,
        valeurEnCause: String(restant),
        detail: 'Le restant trié du lot est négatif après la reprise.',
        tranchee: false,
      });
    }
  });
  anomalies.sort(comparerAnomalies);

  // (10) Suivi et comptes.
  const lieux = new Map<string, SuiviLieu>();
  for (const t of transformes) {
    if (t.lieu.valeurV1 === null || t.lieu.valeurV1.trim() === '') continue;
    const existant = lieux.get(t.lieu.valeurV1);
    if (existant) existant.lots += 1;
    else {
      lieux.set(t.lieu.valeurV1, {
        valeurV1: t.lieu.valeurV1,
        commune: t.lieu.commune,
        site: t.lieu.site,
        regle: t.lieu.regle,
        lots: 1,
      });
    }
  }
  const comptes: Record<string, number> = {};
  for (const c of CATEGORIES_MASSE) {
    comptes[`lots_${c}`] = transformes.filter((t) => t.suivi.categorieMasse === c).length;
  }
  comptes['ajustements'] = ajustements;
  comptes['ajustements_somme_g'] = arrondir3(sommeAjustements);
  comptes['clients_scindes'] = transformes.filter((t) => t.secondClient).length;
  for (const regle of ['parentheses', 'commune_seule', 'decision', 'vide'] as const) {
    comptes[`lieux_${regle}`] = transformes.filter((t) => t.lieu.regle === regle).length;
  }
  for (const type of TYPES_MOUVEMENT) {
    comptes[`sorties_${type}`] = rattachement.suivi.filter((s) => s.type === type).length;
  }
  comptes['sorties_rattachees'] = rattachement.suivi.filter((s) => s.identifiant !== null).length;
  comptes['sorties_ambigues'] = rattachement.anomalies.filter(
    (a) => a.categorie === 'sortie_ambigue',
  ).length;
  comptes['sorties_orphelines'] = rattachement.anomalies.filter(
    (a) => a.categorie === 'sortie_orpheline',
  ).length;
  const sourceTest = (source: string): number =>
    testsLignes.filter((l) => lire(l, 'TabTests', 'source') === source).length;
  comptes['tests_colonnes_v1'] = sourceTest('colonnes v1');
  comptes['tests_remarque_v1'] = sourceTest('remarque v1');
  for (const m of MOTIFS_FRAGMENT) {
    comptes[`fragments_${m}`] = transformes.reduce(
      (n, t) => n + t.fragments.filter((f) => f.motif === m).length,
      0,
    );
  }
  const suivi: SuiviMigration = {
    dateInventaireSerie: decisions.dateInventaireSerie,
    question24: decisions.question24,
    lots: transformes.map((t) => t.suivi),
    sorties: rattachement.suivi,
    lieux: [...lieux.values()],
    comptes,
  };

  // (11) Plan.
  const plan: PlanV2 = {
    format: 'siras-plan-v2',
    version: 1,
    marqueur: MARQUEUR_MIGRATION_V2,
    source: {
      sha256: options.sourceSha256,
      lots: classeur.lots.length,
      sorties: classeur.sorties.length,
    },
    spec: SPEC_V2,
    instructions: instructionsV2(SPEC_V2),
    tables,
    suivi,
    anomalies,
  };
  const erreurs = verifierPlanContreSpec(plan);
  if (erreurs.length > 0) throw new ErreurMigration('plan_invalide', erreurs.join('\n'));
  return plan;
}

/** Sérialisation canonique suivie d'un saut de ligne. */
export function serialiserPlan(plan: PlanV2): string {
  return `${canonique(plan)}\n`;
}

export function condensatPlan(texte: string): string {
  return createHash('sha256').update(texte, 'utf8').digest('hex');
}
