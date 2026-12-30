// Contrats de la synthèse du stock (D-06, D-15), consommés par les cartes du tableau de bord.
import type { SerieExcel } from '../modele/types';
import type { FiltreStock } from './filtreStock';

/** Une carte en échec n'emporte pas les autres (D-15). */
export type Carte<T> = { ok: true; valeur: T } | { ok: false };

/** Un nombre affiché et le filtre du Stock qui l'explique (D-17). */
export interface Visuel {
  filtre: FiltreStock;
  nombre: number;
}

export type Plants =
  | {
      calculable: true;
      nombre: number;
      lotsCalcules: number;
      lotsDisponibles: number;
      /** Date du plus ancien test de germination utilisé ; null si aucun n'est daté. */
      plusAncienTest: SerieExcel | null;
    }
  | { calculable: false; lotsDisponibles: number };

export interface LigneEspece {
  cle: string;
  espece: string;
  code: string | null;
  disponibles: number;
  aTrier: number;
  masseInconnue: number;
  /** Lots encore en stock : somme des trois. */
  lots: number;
  /** null : aucun lot Disponible (« — »), jamais 0. */
  trieG: number | null;
  /** null : aucun lot À trier. */
  brutG: number | null;
  plants: Plants;
  visuel: Visuel;
}

export interface StockParEspece {
  avecDisponible: LigneEspece[];
  sansDisponible: LigneEspece[];
  /** Toutes les espèces de TabEspeces, sans lot comprises : sert à « Trouver une espèce ». */
  toutes: LigneEspece[];
  horsListe: Visuel;
  lotsEnStock: number;
  plusDeLots: { espece: string; lots: number } | null;
}

export interface LigneSeuil {
  cle: string;
  espece: string;
  trieG: number;
  seuilG: number;
  rapport: number;
  aVerifier: boolean;
  /** null : aucun lot encore en stock, la ligne n'est pas cliquable (D-23). */
  visuel: Visuel | null;
}

export interface SousLeSeuil {
  suivies: number;
  sous: LigneSeuil[];
  /** Espèces au seuil illisible, dans l'ordre alphabétique français. */
  illisibles: string[];
}

export interface ColonneAnnee {
  annee: number | null;
  visuel: Visuel;
}

export interface LotAge {
  ligne: number;
  code: string | null;
  numeroGroupe: string;
  espece: string;
  ageMois: number;
  dureeMois: number;
  rapport: number;
}

export interface Vieillissement {
  histogramme: ColonneAnnee[];
  especesSuivies: number;
  /** Espèces de la liste, encore en stock, dont la durée n'est pas renseignée. */
  especesSansDuree: number;
  depasses: LotAge[];
  visuelDepasses: Visuel;
  /** Rapport âge/durée de tous les lots classables, dépassés ou non (D-10). */
  rapports: ReadonlyMap<number, number>;
  /** Espèces à la durée illisible, dans l'ordre alphabétique français. */
  illisibles: string[];
}

export interface ACompleter {
  disponibles: number;
  comptes: number;
  testes: number;
  jamaisComptes: Visuel;
  jamaisTestes: Visuel;
  testsAnciens: Visuel;
  testsSansDate: Visuel;
  especesRenseignees: number;
  especesEnStock: number;
}

export interface Synthese {
  stock: Carte<StockParEspece>;
  sousSeuil: Carte<SousLeSeuil>;
  vieillissement: Carte<Vieillissement>;
  aCompleter: Carte<ACompleter>;
}
