// Contrôle d'une fiche de réception vers une ligne TabStock et 0 à 2 lignes TabTests (APP-02).
// Même agrégat pour la lecture par Claude et la saisie manuelle. Ne produit jamais de valeur
// pour les colonnes à formule, ni « Date de tri » (D-20).
import { ENTETES_V2 } from '../modele/colonnesV2';
import type { SerieExcel, ValeurCellule } from '../modele/types';
import type { ListesV2 } from '../modele/typesV2';
import { cleIdentifiant, construireIdentifiant, verifierIdentifiant } from '../stock/identifiant';
import { analyserDateFiche, verifierDateReception, verifierDateSuivi } from './datesFiche';
import { analyserTaux, NOMS_LISTE } from './controlerFiche';
import { analyserMasse, controlerMasses } from './masses';
import { controlerNumeroLot } from './numeroLotFiche';
import {
  preparerListe,
  rapprocher,
  type ListePreparee,
  type ResultatRapprochement,
} from './rapprocher';
import type { ChampListe, ChampSaisie, Probleme, SaisieFiche } from './types';

export const SOURCE_FICHE_RECEPTION = 'fiche de réception';

export interface ContexteReception {
  listes: ListesV2;
  lots: readonly { identifiant: string; numeroLot: string | null }[];
  numerosFile: readonly string[];
  aujourdhui: Date;
}

export interface ResultatReception {
  valeurs: {
    stock: Readonly<Record<string, ValeurCellule>>;
    tests: readonly Readonly<Record<string, ValeurCellule>>[];
  };
  problemes: readonly Probleme[];
  pret: boolean;
  numeroLot: string | null;
  numeroPropose: string | null;
  identifiant: string | null;
}

const texte = (saisie: SaisieFiche, champ: ChampSaisie): string => saisie.textes[champ] ?? '';
const rempli = (s: string): boolean => s.trim() !== '';
const sansEspaces = (s: string): string => s.replace(/[\s\u00a0\u202f]/g, '');

export function controlerReception(
  saisie: SaisieFiche,
  contexte: ContexteReception,
): ResultatReception {
  const problemes: Probleme[] = [];
  const stock: Record<string, ValeurCellule> = {};
  const { listes } = contexte;

  // Date de réception
  let reception: SerieExcel | null = null;
  const brutReception = texte(saisie, 'dateReception');
  if (!rempli(brutReception)) {
    problemes.push({
      champ: 'dateReception',
      gravite: 'erreur',
      code: 'date_reception_absente',
      message: 'La date de réception est obligatoire.',
    });
  } else {
    const r = analyserDateFiche(brutReception, 'dateReception');
    problemes.push(...r.problemes);
    reception = r.serie;
    if (reception !== null) {
      problemes.push(...verifierDateReception(reception, contexte.aujourdhui));
      stock[ENTETES_V2.TabStock.dateReception] = { type: 'date', serie: reception };
    }
  }

  // Numéro de lot
  const num = controlerNumeroLot({
    texte: saisie.textes.numeroLot,
    origine: saisie.origineNumero,
    dateReception: reception,
    numerosBase: contexte.lots.flatMap((l) => (l.numeroLot === null ? [] : [l.numeroLot])),
    numerosFile: contexte.numerosFile,
  });
  problemes.push(...num.problemes);
  if (num.numero !== null)
    stock[ENTETES_V2.TabStock.numeroLot] = { type: 'texte', valeur: num.numero };

  // Listes : retourne la valeur retenue (ou null si bloquant)
  const resoudre = (
    champ: ChampSaisie,
    liste: ChampListe,
    brut: string,
    r: ResultatRapprochement,
    entete: string,
    equivalents: readonly ChampListe[] = [],
  ): string | null => {
    const libre = brut.trim();
    if (r.statut === 'exact' && r.valeur !== undefined) {
      stock[entete] = { type: 'texte', valeur: r.valeur };
      return r.valeur;
    }
    if ([liste, ...equivalents].some((l) => saisie.horsListe.includes(l))) {
      stock[entete] = { type: 'texte', valeur: libre };
      problemes.push({
        champ,
        gravite: 'avertissement',
        code: 'hors_liste',
        message: `« ${libre} » n'est pas dans la liste (${NOMS_LISTE[liste]}) : il sera écrit tel quel.`,
      });
      return libre;
    }
    if (r.statut === 'candidats') {
      const meilleur = r.candidats[0]!.valeur;
      problemes.push({
        champ,
        gravite: 'erreur',
        code: 'choisir_dans_liste',
        message: `Choisissez ${NOMS_LISTE[liste]} parmi les valeurs proches de « ${libre} », ou gardez votre texte.`,
        candidats: r.candidats.map((c) => c.valeur),
        action: { libelle: `Utiliser « ${meilleur} »`, valeur: meilleur },
      });
      return null;
    }
    problemes.push({
      champ,
      gravite: 'erreur',
      code: 'hors_liste_a_confirmer',
      message: `« ${libre} » n'est dans aucune liste (${NOMS_LISTE[liste]}) : gardez votre texte pour le confirmer.`,
    });
    return null;
  };

  // Espèce (porte le code de l'identifiant)
  let codeEspece: string | null = null;
  const brutEspece = texte(saisie, 'espece');
  if (!rempli(brutEspece)) {
    problemes.push({
      champ: 'espece',
      gravite: 'erreur',
      code: 'espece_absente',
      message: "L'espèce est obligatoire.",
    });
  } else {
    const liste: ListePreparee = preparerListe(
      listes.especes.map((e) => ({ valeur: e.espece, code: e.code })),
    );
    const retenue = resoudre(
      'espece',
      'espece',
      brutEspece,
      rapprocher(brutEspece, liste),
      'Espèce',
    );
    if (retenue !== null) {
      codeEspece = listes.especes.find((e) => e.espece === retenue)?.code ?? null;
    }
  }

  // Commune et site : rapprochés séparément. « lieu » (fiches du cycle 1) vaut pour les deux.
  const simples: [ChampSaisie, ChampListe, readonly string[], string, readonly ChampListe[]][] = [
    ['commune', 'commune', listes.communes, 'Commune', ['lieu']],
    ['site', 'site', listes.sites.map((s) => s.site), 'Site', ['lieu']],
    ['client', 'client', listes.clients, 'Client', []],
    ['collecteur', 'collecteur', listes.collecteurs, 'Collecteur', []],
    ['lieuStockage', 'lieuStockage', listes.lieuxStockage, 'Lieu de stockage', []],
  ];
  for (const [champ, liste, source, entete, equivalents] of simples) {
    const brut = texte(saisie, champ);
    if (!rempli(brut)) continue;
    const prepare = preparerListe(source.map((valeur) => ({ valeur })));
    resoudre(champ, liste, brut, rapprocher(brut, prepare), entete, equivalents);
  }

  // Masses (D-24)
  const brute = analyserMasse(
    texte(saisie, 'masseBrute'),
    saisie.textes.masseBruteUnite,
    'masseBrute',
  );
  const triee = analyserMasse(
    texte(saisie, 'masseTriee'),
    saisie.textes.masseTrieeUnite,
    'masseTriee',
  );
  problemes.push(
    ...brute.problemes,
    ...triee.problemes,
    ...controlerMasses(brute.grammes, triee.grammes).filter((p) => p.code !== 'stock_inconnu'),
  );
  if (triee.grammes === 0) {
    problemes.push({
      champ: 'masseTriee',
      gravite: 'erreur',
      code: 'masse_triee_zero',
      message:
        "Une masse triée à 0 rendrait le lot Épuisé : laissez le champ vide si le lot n'est pas encore trié.",
    });
  }
  if (!rempli(texte(saisie, 'masseBrute'))) {
    problemes.push({
      champ: 'masseBrute',
      gravite: 'avertissement',
      code: 'masse_brute_absente',
      message: "La masse brute n'est pas renseignée.",
    });
  }
  if (brute.grammes !== null)
    stock[ENTETES_V2.TabStock.masseBrute] = { type: 'nombre', valeur: brute.grammes };
  if (triee.grammes !== null && triee.grammes > 0) {
    stock[ENTETES_V2.TabStock.masseTriee] = { type: 'nombre', valeur: triee.grammes };
  }

  // Nombre de sacs
  const brutSacs = sansEspaces(texte(saisie, 'nombreSacs'));
  if (brutSacs !== '') {
    if (/^[0-9]+$/.test(brutSacs) && Number(brutSacs) > 0) {
      stock[ENTETES_V2.TabStock.nombreSacs] = { type: 'nombre', valeur: Number(brutSacs) };
    } else {
      problemes.push({
        champ: 'nombreSacs',
        gravite: 'erreur',
        code: 'nombre_sacs_invalide',
        message: `Le nombre de sacs « ${texte(saisie, 'nombreSacs').trim()} » doit être un entier supérieur à 0.`,
      });
    }
  }

  const remarques = texte(saisie, 'remarques');
  if (rempli(remarques))
    stock[ENTETES_V2.TabStock.remarques] = { type: 'texte', valeur: remarques };

  // Identifiant (D-05)
  let identifiant: string | null = null;
  if (num.numero !== null) {
    const c = construireIdentifiant(codeEspece, num.numero);
    if (c.corrections.includes('code_absent') && rempli(brutEspece)) {
      problemes.push({
        champ: 'espece',
        gravite: 'avertissement',
        code: 'code_espece_absent',
        message:
          "L'espèce n'a pas de code dans l'onglet Espèces : l'identifiant commencera par INCONNU.",
      });
    }
    const v = verifierIdentifiant(c.identifiant);
    if (!v.valide) {
      problemes.push({
        champ: 'numeroLot',
        gravite: 'erreur',
        code: 'identifiant_invalide',
        message: `L'identifiant ${c.identifiant} n'est pas valide (${v.raison}).`,
      });
    } else if (
      contexte.lots.some((l) => cleIdentifiant(l.identifiant) === cleIdentifiant(c.identifiant))
    ) {
      problemes.push({
        champ: 'numeroLot',
        gravite: 'erreur',
        code: 'identifiant_existant',
        message: `L'identifiant ${c.identifiant} existe déjà dans la base : changez le numéro de lot.`,
      });
    } else {
      identifiant = c.identifiant;
      stock[ENTETES_V2.TabStock.identifiant] = { type: 'texte', valeur: c.identifiant };
    }
  }

  // Tests (D-15) : comptage et germination
  const tests: Record<string, ValeurCellule>[] = [];
  const construireTest = (
    type: 'comptage' | 'germination',
    champDate: 'dateComptage' | 'dateGermination',
    resultat: { entete: string; valeur: number } | null,
  ): void => {
    let date: SerieExcel | null = null;
    const brutDate = texte(saisie, champDate);
    if (rempli(brutDate)) {
      const r = analyserDateFiche(brutDate, champDate);
      problemes.push(...r.problemes);
      if (r.serie !== null) {
        problemes.push(...verifierDateSuivi(champDate, r.serie, reception, contexte.aujourdhui));
        date = r.serie;
      }
    }
    if (resultat === null) {
      if (date !== null) {
        problemes.push({
          champ: champDate,
          gravite: 'avertissement',
          code: 'test_sans_resultat',
          message: 'Date sans résultat : aucun test ne sera créé.',
        });
      }
      return;
    }
    if (identifiant === null) return;
    const ligne: Record<string, ValeurCellule> = {
      [ENTETES_V2.TabTests.identifiant]: { type: 'texte', valeur: identifiant },
    };
    if (date !== null) ligne[ENTETES_V2.TabTests.date] = { type: 'date', serie: date };
    ligne[ENTETES_V2.TabTests.type] = { type: 'texte', valeur: type };
    ligne[resultat.entete] = { type: 'nombre', valeur: resultat.valeur };
    ligne[ENTETES_V2.TabTests.source] = { type: 'texte', valeur: SOURCE_FICHE_RECEPTION };
    tests.push(ligne);
  };

  let comptage: { entete: string; valeur: number } | null = null;
  const brutGpg = sansEspaces(texte(saisie, 'grainesParGramme'));
  if (brutGpg !== '') {
    const n = Number(brutGpg.replace(',', '.'));
    if (/^[0-9]+([.,][0-9]+)?$/.test(brutGpg) && n > 0) {
      comptage = { entete: ENTETES_V2.TabTests.grainesParGramme, valeur: n };
    } else {
      problemes.push({
        champ: 'grainesParGramme',
        gravite: 'erreur',
        code: 'graines_par_gramme_invalide',
        message: `Le nombre de graines par gramme « ${texte(saisie, 'grainesParGramme').trim()} » doit être un nombre supérieur à 0.`,
      });
    }
  }
  construireTest('comptage', 'dateComptage', comptage);

  let germination: { entete: string; valeur: number } | null = null;
  const brutTaux = texte(saisie, 'tauxGermination');
  if (rempli(brutTaux)) {
    const t = analyserTaux(brutTaux);
    problemes.push(...t.problemes);
    if (t.fraction !== null)
      germination = { entete: ENTETES_V2.TabTests.tauxGermination, valeur: t.fraction };
  }
  construireTest('germination', 'dateGermination', germination);

  return {
    valeurs: { stock, tests },
    problemes,
    pret: !problemes.some((p) => p.gravite === 'erreur'),
    numeroLot: num.numero,
    numeroPropose: num.numeroPropose,
    identifiant,
  };
}
