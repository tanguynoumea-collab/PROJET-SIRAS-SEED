// Contrats partagés du domaine : aucune dépendance, aucun DOM.

export type Grammes = number;
/** Numéro de série Excel, système 1900 (25569 = 1970-01-01). */
export type SerieExcel = number;
export type NomTable = 'TabStock' | 'TabSorties';

export interface ColonneTable {
  nom: string;
  lettre: string;
  formule: boolean;
}

export interface SchemaTable {
  nom: NomTable;
  feuille: string;
  cheminFeuille: string;
  cheminTable: string;
  ref: string;
  premiereLigne: number;
  derniereLigne: number;
  colonnes: readonly ColonneTable[];
}

export interface Lot {
  ligne: number;
  numeroLot: string;
  espece: string | null;
  dateReception: SerieExcel | null;
  lieuCollecte: string | null;
  client: string | null;
  collecteur: string | null;
  masseBruteG: Grammes | null;
  masseTrieeG: Grammes | null;
  dateComptage: SerieExcel | null;
  grainesParGramme: number | null;
  dateGermination: SerieExcel | null;
  /** Fraction 0..1, comme dans le classeur. */
  tauxGermination: number | null;
  remarques: string | null;
}

export interface Sortie {
  ligne: number;
  numeroLot: string;
  dateSortie: SerieExcel | null;
  poidsFourniG: Grammes | null;
  destination: string | null;
  remarques: string | null;
}

export interface EspeceListe {
  nomLatin: string;
  code: string | null;
}

export interface Listes {
  especes: EspeceListe[];
  sites: string[];
  clients: string[];
  collecteurs: string[];
  lieuxStockage: string[];
  destinations: string[];
}

export interface Classeur {
  listes: Listes;
  lots: Lot[];
  sorties: Sortie[];
  schemas: { stock: SchemaTable; sorties: SchemaTable };
  premiereLigneLibre: { stock: number | null; sorties: number | null };
}

export type ValeurCellule =
  | { type: 'texte'; valeur: string }
  | { type: 'nombre'; valeur: number }
  | { type: 'date'; serie: SerieExcel };
