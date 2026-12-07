// Contrôle d'une sortie avant écriture dans TabSorties. Pur : aucun DOM, aucune capacité de la plateforme.
import { preparerListe, rapprocher } from '../controles/rapprocher';
import type { Classeur, Lot, SerieExcel, ValeurCellule } from '../modele/types';
import type { IndexLots } from '../recherche/indexer';
import { calculerStock, type StatutStock } from '../stock/stock';
import { analyserPoids } from './saisieSortie';
import { valeursLigneSortie } from './valeurs';

export interface SaisieSortie {
  numeroLot: string;
  dateSerie: SerieExcel | null;
  poidsTexte: string;
  destination: string;
  /** Texte hors liste accepté seulement après confirmation explicite. */
  destinationHorsListeConfirmee: boolean;
  remarque: string;
}

export interface ContexteSortie {
  classeur: Classeur;
  index: IndexLots;
  aujourdhui: SerieExcel;
}

export type CodeProblemeSortie =
  | 'lot_vide'
  | 'lot_introuvable'
  | 'lot_en_double'
  | 'poids_invalide'
  | 'date_absente'
  | 'date_future'
  | 'date_ancienne'
  | 'date_avant_reception'
  | 'destination_vide'
  | 'destination_hors_liste'
  | 'destination_hors_liste_confirmee'
  | 'stock_insuffisant'
  | 'stock_epuise'
  | 'stock_inconnu';

export interface ProblemeSortie {
  code: CodeProblemeSortie;
  champ: 'lot' | 'date' | 'poids' | 'destination' | 'stock';
  gravite: 'erreur' | 'avertissement';
  message: string;
}

export interface ResultatControleSortie {
  pret: boolean;
  problemes: ProblemeSortie[];
  lot: Lot | null;
  statut: StatutStock | null;
  poidsG: number | null;
  destinationRetenue: string | null;
  candidatsDestination: string[];
  valeurs: Record<string, ValeurCellule>;
}

export const MESSAGES_SORTIE = {
  lotVide: 'Indiquez le lot.',
  lotIntrouvable: (n: string) => `Aucun lot ${n}. Vérifier le numéro ?`,
  lotEnDouble: 'Ce numéro est porté par plusieurs lots : la sortie ne peut pas être rattachée.',
  poids: 'Indiquez un poids en grammes supérieur à 0.',
  dateAbsente: 'Indiquez la date de sortie.',
  dateFuture: 'La date est dans le futur.',
  dateAncienne: 'La date est très ancienne : vérifiez-la.',
  avantReception: 'Cette date est avant la réception du lot.',
  destinationVide: 'Indiquez la destination.',
  destinationHorsListe: 'Choisissez une destination dans la liste.',
  destinationConfirmee: 'Destination hors liste : elle sera écrite telle quelle.',
  stockInsuffisant: (restant: string) => `Stock insuffisant : il reste ${restant} g.`,
  stockEpuise: (motif: string) => `Stock insuffisant : ce lot est marqué épuisé (« ${motif} »).`,
  stockInconnuOrigine: "Stock inconnu : masse d'origine connue, stock non suivi.",
  stockInconnu: 'Stock inconnu : masse triée non renseignée, stock non suivi.',
} as const;

const SERIE_2016 = 42370;

const LIBELLES_EPUISE = {
  elimine: 'Éliminé',
  entierement_fourni: 'Entièrement fourni',
  entierement_seme: 'Entièrement semé',
} as const;

const nombreFr = (n: number): string =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);

export function controlerSortie(saisie: SaisieSortie, ctx: ContexteSortie): ResultatControleSortie {
  const { classeur, index, aujourdhui } = ctx;
  const problemes: ProblemeSortie[] = [];
  const ajouter = (
    code: CodeProblemeSortie,
    champ: ProblemeSortie['champ'],
    gravite: ProblemeSortie['gravite'],
    message: string,
  ): void => {
    problemes.push({ code, champ, gravite, message });
  };

  // 1. Lot
  const n = saisie.numeroLot.trim();
  let lot: Lot | null = null;
  let enDouble = false;
  if (n === '') {
    ajouter('lot_vide', 'lot', 'erreur', MESSAGES_SORTIE.lotVide);
  } else {
    const trouves = classeur.lots.filter((l) => l.numeroLot === n);
    if (trouves.length === 0) {
      ajouter('lot_introuvable', 'lot', 'erreur', MESSAGES_SORTIE.lotIntrouvable(n));
    } else if (trouves.length > 1 || (index.occurrencesNumero.get(n) ?? 0) > 1) {
      enDouble = true;
      ajouter('lot_en_double', 'lot', 'erreur', MESSAGES_SORTIE.lotEnDouble);
    } else {
      lot = trouves[0] ?? null;
    }
  }

  // 2. Poids
  const poids = analyserPoids(saisie.poidsTexte);
  const poidsG = poids !== null && poids >= 0.01 ? poids : null;
  if (poidsG === null) ajouter('poids_invalide', 'poids', 'erreur', MESSAGES_SORTIE.poids);

  // 3. Date
  const date = saisie.dateSerie;
  if (date === null) {
    ajouter('date_absente', 'date', 'erreur', MESSAGES_SORTIE.dateAbsente);
  } else {
    if (date > aujourdhui) ajouter('date_future', 'date', 'erreur', MESSAGES_SORTIE.dateFuture);
    else if (date < SERIE_2016) {
      ajouter('date_ancienne', 'date', 'avertissement', MESSAGES_SORTIE.dateAncienne);
    }
    if (lot !== null && lot.dateReception != null && date < lot.dateReception) {
      ajouter('date_avant_reception', 'date', 'avertissement', MESSAGES_SORTIE.avantReception);
    }
  }

  // 4. Destination
  const texteDest = saisie.destination.trim();
  let destinationRetenue: string | null = null;
  let candidatsDestination: string[] = [];
  if (texteDest === '') {
    ajouter('destination_vide', 'destination', 'erreur', MESSAGES_SORTIE.destinationVide);
  } else {
    const r = rapprocher(
      texteDest,
      preparerListe(classeur.listes.destinations.map((valeur) => ({ valeur }))),
    );
    if (r.statut === 'exact' && r.valeur !== undefined) {
      destinationRetenue = r.valeur;
    } else if (saisie.destinationHorsListeConfirmee) {
      destinationRetenue = texteDest;
      ajouter(
        'destination_hors_liste_confirmee',
        'destination',
        'avertissement',
        MESSAGES_SORTIE.destinationConfirmee,
      );
    } else {
      candidatsDestination = r.candidats.map((c) => c.valeur);
      ajouter(
        'destination_hors_liste',
        'destination',
        'erreur',
        MESSAGES_SORTIE.destinationHorsListe,
      );
    }
  }

  // 5. Stock (lot unique seulement)
  let statut: StatutStock | null = null;
  if (lot !== null && !enDouble) {
    statut =
      index.parLigne.get(lot.ligne)?.statut ??
      calculerStock(lot, index.sortiesParNumero.get(n) ?? []);
    if (statut.type === 'connu') {
      if (statut.restantG < 0 || (poidsG !== null && poidsG > statut.restantG + 1e-9)) {
        ajouter(
          'stock_insuffisant',
          'stock',
          'erreur',
          MESSAGES_SORTIE.stockInsuffisant(nombreFr(statut.restantG)),
        );
      }
    } else if (statut.type === 'epuise') {
      ajouter(
        'stock_epuise',
        'stock',
        'erreur',
        MESSAGES_SORTIE.stockEpuise(LIBELLES_EPUISE[statut.motif]),
      );
    } else if (statut.motif === 'masse_origine_en_remarque') {
      const base = MESSAGES_SORTIE.stockInconnuOrigine;
      const message =
        statut.masseOrigineG != null
          ? `${base.slice(0, -1)} (environ ${nombreFr(statut.masseOrigineG)} g à l'origine).`
          : base;
      ajouter('stock_inconnu', 'stock', 'avertissement', message);
    } else {
      ajouter('stock_inconnu', 'stock', 'avertissement', MESSAGES_SORTIE.stockInconnu);
    }
  }

  const pret = !problemes.some((p) => p.gravite === 'erreur');
  const valeurs: Record<string, ValeurCellule> =
    pret && lot !== null && date !== null && poidsG !== null
      ? valeursLigneSortie({
          numeroLot: lot.numeroLot,
          dateSerie: date,
          poidsG,
          destination: destinationRetenue,
          remarque: saisie.remarque,
        })
      : {};

  return {
    pret,
    problemes,
    lot,
    statut,
    poidsG,
    destinationRetenue,
    candidatsDestination,
    valeurs,
  };
}
