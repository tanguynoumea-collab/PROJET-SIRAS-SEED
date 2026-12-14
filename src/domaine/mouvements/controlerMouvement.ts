// Contrôle d'un mouvement typé avant écriture dans TabMouvements (MVT-01, MVT-03, APP-06).
// Pur : aucun DOM. Le statut et le restant viennent de la vue calculée, jamais de l'écran (D-23).
// Le mouvement est rattaché à l'identifiant exact du lot, jamais au seul numéro (MVT-03).
import { ENTETES_V2 } from '../modele/colonnesV2';
import { preparerListe, rapprocher } from '../controles/rapprocher';
import type { SerieExcel, ValeurCellule } from '../modele/types';
import type { ListesV2 } from '../modele/typesV2';
import { cleIdentifiant } from '../stock/identifiant';
import { nettoyerTexte } from '../xlsx/cellules';
import type { LotCalcule, VueBase } from '../stock/vueLots';
import { estAnnulation, marquerAnnulationsMouvements } from './annulation';
import { analyserPoids, arrondirCentieme } from './masse';

/** Fusion sortie et fusion entrée ne sont jamais proposées ici (D-06). */
export const TYPES_SAISIS = [
  'sortie chantier',
  'semis pépinière',
  'vente',
  'élimination',
  "ajustement d'inventaire",
] as const;
export type TypeSaisi = (typeof TYPES_SAISIS)[number];

export type SensAjustement = 'en moins' | 'en plus';

export interface SaisieMouvement {
  lot: string;
  type: TypeSaisi;
  dateSerie: SerieExcel | null;
  masseTexte: string;
  destination: string;
  /** Texte hors liste accepté seulement après confirmation explicite. */
  destinationHorsListeConfirmee: boolean;
  sens: SensAjustement;
  motif: string;
  brut: boolean;
  remarque: string;
  /** Mouvement identique à un mouvement existant, confirmé explicitement. */
  doublonConfirme?: boolean;
}

export interface ContexteMouvement {
  vue: VueBase;
  listes: ListesV2;
  aujourdhui: SerieExcel;
}

export type CodeProblemeMouvement =
  | 'lot_vide'
  | 'lot_introuvable'
  | 'lot_en_double'
  | 'statut_refuse'
  | 'brut_non_permis'
  | 'masse_invalide'
  | 'stock_insuffisant'
  | 'brut_insuffisant'
  | 'motif_absent'
  | 'date_absente'
  | 'date_future'
  | 'date_ancienne'
  | 'date_avant_reception'
  | 'destination_vide'
  | 'destination_hors_liste'
  | 'destination_hors_liste_confirmee'
  | 'mouvement_en_double';

export interface ProblemeMouvement {
  code: CodeProblemeMouvement;
  champ: 'lot' | 'type' | 'date' | 'masse' | 'destination' | 'motif' | 'brut';
  gravite: 'erreur' | 'avertissement';
  message: string;
}

export interface ResultatControleMouvement {
  pret: boolean;
  problemes: ProblemeMouvement[];
  lot: LotCalcule | null;
  /** Masse SIGNÉE telle qu'elle sera écrite. */
  masseG: number | null;
  /** Lot trouvé et au statut « À trier » : la case Sortie de brut peut être proposée. */
  brutPossible: boolean;
  destinationRetenue: string | null;
  candidatsDestination: string[];
  /** Un mouvement identique non annulé existe déjà (07.1 D-03). */
  doublon: boolean;
  valeurs: Record<string, ValeurCellule>;
}

const nombreFr = (n: number): string =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);

export const MESSAGES_MOUVEMENT = {
  lotVide: 'Indiquez le lot.',
  lotIntrouvable: (n: string) => `Aucun lot ${n}. Vérifier le numéro ?`,
  lotEnDouble:
    'Cet identifiant est porté par plusieurs lots : le mouvement ne peut pas être rattaché.',
  masse: 'Indiquez une masse en grammes supérieure à 0.',
  dateAbsente: 'Indiquez la date du mouvement.',
  dateFuture: 'La date est dans le futur.',
  dateAncienne: 'La date est très ancienne : vérifiez-la.',
  avantReception: 'Cette date est avant la réception du lot.',
  destinationVide: 'Indiquez la destination.',
  destinationHorsListe: 'Choisissez une destination dans la liste.',
  destinationConfirmee: 'Destination hors liste : elle sera écrite telle quelle.',
  cloture: (statut: string) => `Ce lot est clôturé (${statut}) : aucune sortie possible`,
  masseInconnue: "Ce lot n'a aucune masse enregistrée : aucune sortie possible",
  epuise: 'Ce lot est épuisé : aucune sortie possible',
  nonTrie: "Ce lot n'est pas encore trié : enregistrez le tri, ou cochez Sortie de brut",
  nonTrieAjustement: "Ce lot n'est pas encore trié : la masse triée ne peut pas être corrigée.",
  brutNonPermis: "La sortie de brut n'est possible que pour un lot À trier.",
  stockInsuffisant: (restant: number) => `Stock insuffisant : il reste ${nombreFr(restant)} g.`,
  brutInsuffisant: (restant: number) =>
    `Masse brute insuffisante : il reste ${nombreFr(restant)} g de brut.`,
  motifAjustement: "Indiquez le motif de l'ajustement.",
  motifElimination: "Choisissez le motif de l'élimination.",
  enDouble:
    'Un mouvement identique existe déjà pour ce lot à cette date. Cochez la case pour l’enregistrer une seconde fois.',
} as const;

const SERIE_2016 = 42370;
const TYPES_AVEC_DESTINATION: readonly TypeSaisi[] = [
  'sortie chantier',
  'semis pépinière',
  'vente',
];
const AJUSTEMENT: TypeSaisi = "ajustement d'inventaire";

export function controlerMouvement(
  saisie: SaisieMouvement,
  ctx: ContexteMouvement,
): ResultatControleMouvement {
  const { vue, listes, aujourdhui } = ctx;
  const problemes: ProblemeMouvement[] = [];
  const ajouter = (
    code: CodeProblemeMouvement,
    champ: ProblemeMouvement['champ'],
    gravite: ProblemeMouvement['gravite'],
    message: string,
  ): void => {
    problemes.push({ code, champ, gravite, message });
  };
  const estAjustement = saisie.type === AJUSTEMENT;

  // 1. Lot : par identifiant exact (sans casse), jamais par numéro.
  const identifiant = saisie.lot.trim();
  let lot: LotCalcule | null = null;
  if (identifiant === '') {
    ajouter('lot_vide', 'lot', 'erreur', MESSAGES_MOUVEMENT.lotVide);
  } else {
    const trouves = vue.parCle.get(cleIdentifiant(identifiant)) ?? [];
    if (trouves.length === 0) {
      ajouter('lot_introuvable', 'lot', 'erreur', MESSAGES_MOUVEMENT.lotIntrouvable(identifiant));
    } else if (trouves.length > 1) {
      ajouter('lot_en_double', 'lot', 'erreur', MESSAGES_MOUVEMENT.lotEnDouble);
    } else {
      lot = trouves[0] ?? null;
    }
  }

  // 2. Masse saisie (toujours positive ; le signe est décidé plus bas)
  const poids = analyserPoids(saisie.masseTexte);
  const masseSaisie = poids !== null && poids >= 0.01 ? poids : null;
  if (masseSaisie === null) ajouter('masse_invalide', 'masse', 'erreur', MESSAGES_MOUVEMENT.masse);

  // 3. Date
  const date = saisie.dateSerie;
  if (date === null) {
    ajouter('date_absente', 'date', 'erreur', MESSAGES_MOUVEMENT.dateAbsente);
  } else {
    if (date > aujourdhui) ajouter('date_future', 'date', 'erreur', MESSAGES_MOUVEMENT.dateFuture);
    else if (date < SERIE_2016) {
      ajouter('date_ancienne', 'date', 'avertissement', MESSAGES_MOUVEMENT.dateAncienne);
    }
    const reception = lot?.lot.dateReception ?? null;
    if (reception !== null && date < reception) {
      ajouter('date_avant_reception', 'date', 'avertissement', MESSAGES_MOUVEMENT.avantReception);
    }
  }

  // 4. Destination (sorties chantier, semis et ventes seulement)
  let destinationRetenue: string | null = null;
  let candidatsDestination: string[] = [];
  if (TYPES_AVEC_DESTINATION.includes(saisie.type)) {
    // 07.1 D-02 : les valeurs contrôlées sont exactement celles qui seront écrites.
    const texteDest = nettoyerTexte(saisie.destination).trim();
    if (texteDest === '') {
      ajouter('destination_vide', 'destination', 'erreur', MESSAGES_MOUVEMENT.destinationVide);
    } else {
      const r = rapprocher(
        texteDest,
        preparerListe(listes.destinations.map((valeur) => ({ valeur }))),
      );
      if (r.statut === 'exact' && r.valeur !== undefined) {
        destinationRetenue = r.valeur;
      } else if (saisie.destinationHorsListeConfirmee) {
        destinationRetenue = texteDest;
        ajouter(
          'destination_hors_liste_confirmee',
          'destination',
          'avertissement',
          MESSAGES_MOUVEMENT.destinationConfirmee,
        );
      } else {
        candidatsDestination = r.candidats.map((c) => c.valeur);
        ajouter(
          'destination_hors_liste',
          'destination',
          'erreur',
          MESSAGES_MOUVEMENT.destinationHorsListe,
        );
      }
    }
  }

  // 5. Motif (ajustement et élimination)
  const motif = nettoyerTexte(saisie.motif).trim();
  if (estAjustement && motif === '') {
    ajouter('motif_absent', 'motif', 'erreur', MESSAGES_MOUVEMENT.motifAjustement);
  } else if (saisie.type === 'élimination' && !listes.motifs.includes(motif)) {
    ajouter('motif_absent', 'motif', 'erreur', MESSAGES_MOUVEMENT.motifElimination);
  }

  // 6. Règles par statut (lues dans la vue)
  let porteSur: 'trié' | 'brut' = 'trié';
  let masseEcrite: number | null = null;
  const brutPossible = lot !== null && lot.famille === 'a_trier';
  if (lot !== null) {
    const refuser = (message: string): void => ajouter('statut_refuse', 'type', 'erreur', message);
    const restant = lot.restantG ?? 0;
    switch (lot.famille) {
      case 'cloture':
        refuser(MESSAGES_MOUVEMENT.cloture(lot.statut));
        break;
      case 'masse_inconnue':
        refuser(MESSAGES_MOUVEMENT.masseInconnue);
        break;
      case 'a_trier':
        if (estAjustement) {
          refuser(MESSAGES_MOUVEMENT.nonTrieAjustement);
        } else if (!saisie.brut) {
          refuser(MESSAGES_MOUVEMENT.nonTrie);
        } else {
          porteSur = 'brut';
          const reste = (lot.lot.masseBruteG ?? 0) - lot.sortiBrutG;
          if (masseSaisie !== null && masseSaisie > reste + 1e-9) {
            ajouter(
              'brut_insuffisant',
              'masse',
              'erreur',
              MESSAGES_MOUVEMENT.brutInsuffisant(Math.max(0, reste)),
            );
          }
        }
        break;
      case 'epuise':
        if (!estAjustement) {
          refuser(MESSAGES_MOUVEMENT.epuise);
          break;
        }
        if (masseSaisie !== null && saisie.sens === 'en moins' && masseSaisie > restant + 1e-9) {
          ajouter(
            'stock_insuffisant',
            'masse',
            'erreur',
            MESSAGES_MOUVEMENT.stockInsuffisant(Math.max(0, restant)),
          );
        }
        break;
      case 'disponible': {
        const enMoins = !estAjustement || saisie.sens === 'en moins';
        if (enMoins && masseSaisie !== null && masseSaisie > restant + 1e-9) {
          ajouter(
            'stock_insuffisant',
            'masse',
            'erreur',
            MESSAGES_MOUVEMENT.stockInsuffisant(restant),
          );
        }
        break;
      }
    }
    if (saisie.brut && !estAjustement && lot.famille !== 'a_trier') {
      ajouter('brut_non_permis', 'brut', 'erreur', MESSAGES_MOUVEMENT.brutNonPermis);
    }
  }

  if (masseSaisie !== null) {
    masseEcrite = estAjustement && saisie.sens === 'en plus' ? -masseSaisie : masseSaisie;
  }

  // 07.1 D-03 : un mouvement identique à un mouvement non annulé demande une confirmation.
  let doublon = false;
  if (lot !== null && date !== null && masseEcrite !== null) {
    const etats = marquerAnnulationsMouvements(lot.mouvements);
    const masseVoulue = arrondirCentieme(masseEcrite);
    doublon = lot.mouvements.some(
      (m) =>
        !estAnnulation(m) &&
        etats.get(m.ligne) !== 'annulee' &&
        m.date === date &&
        (m.typeMouvement ?? '').toLowerCase() === saisie.type &&
        m.masseG !== null &&
        Math.abs(m.masseG - masseVoulue) < 1e-9 &&
        (m.destination ?? null) === destinationRetenue,
    );
    if (doublon)
      ajouter('mouvement_en_double', 'type', 'avertissement', MESSAGES_MOUVEMENT.enDouble);
  }

  const pret =
    !problemes.some((p) => p.gravite === 'erreur') && (!doublon || saisie.doublonConfirme === true);
  const valeurs: Record<string, ValeurCellule> = {};
  if (pret && lot !== null && date !== null && masseEcrite !== null) {
    valeurs[ENTETES_V2.TabMouvements.identifiant] = { type: 'texte', valeur: lot.lot.identifiant };
    valeurs[ENTETES_V2.TabMouvements.date] = { type: 'date', serie: date };
    valeurs[ENTETES_V2.TabMouvements.typeMouvement] = { type: 'texte', valeur: saisie.type };
    valeurs[ENTETES_V2.TabMouvements.porteSur] = { type: 'texte', valeur: porteSur };
    valeurs[ENTETES_V2.TabMouvements.masse] = {
      type: 'nombre',
      valeur: arrondirCentieme(masseEcrite),
    };
    if (destinationRetenue !== null) {
      valeurs[ENTETES_V2.TabMouvements.destination] = { type: 'texte', valeur: destinationRetenue };
    }
    // Convention 06-D1 (provisoire) : le motif ouvre les Remarques, TabMouvements n'a pas de colonne Motif.
    const remarque = nettoyerTexte(saisie.remarque).trim();
    const avecMotif = estAjustement || saisie.type === 'élimination';
    const texteRemarques = avecMotif
      ? remarque === ''
        ? motif
        : `${motif} — ${remarque}`
      : remarque;
    if (texteRemarques !== '')
      valeurs[ENTETES_V2.TabMouvements.remarques] = { type: 'texte', valeur: texteRemarques };
  }

  return {
    pret,
    problemes,
    lot,
    masseG: masseEcrite,
    brutPossible,
    destinationRetenue,
    candidatsDestination,
    doublon,
    valeurs,
  };
}
