// Modèle du classeur au format 2 (phase 6). Les clés suivent les `cle` de SPEC_V2.
import type { SchemaTableGenerique } from '../xlsx/schema';
import type { Grammes, SerieExcel } from './types';

export type NomTableV2 = 'TabStock' | 'TabMouvements' | 'TabTests';

export interface LotV2 {
  ligne: number;
  identifiant: string;
  numeroLot: string | null;
  espece: string | null;
  dateReception: SerieExcel | null;
  commune: string | null;
  site: string | null;
  client: string | null;
  secondClient: string | null;
  collecteur: string | null;
  masseBruteG: Grammes | null;
  masseTrieeG: Grammes | null;
  dateTri: SerieExcel | null;
  nombreSacs: number | null;
  lieuStockage: string | null;
  ancienNumero: string | null;
  cloture: string | null;
  motifCloture: string | null;
  fusionneDans: string | null;
  dateCloture: SerieExcel | null;
  clotureAnnulee: SerieExcel | null;
  remarques: string | null;
}

export interface MouvementV2 {
  ligne: number;
  identifiant: string | null;
  date: SerieExcel | null;
  typeMouvement: string | null;
  porteSur: string | null;
  masseG: Grammes | null;
  destination: string | null;
  remarques: string | null;
  numeroLotV1: string | null;
}

export interface TestV2 {
  ligne: number;
  identifiant: string | null;
  date: SerieExcel | null;
  type: string | null;
  grainesParGramme: number | null;
  /** Fraction 0..1, comme dans le classeur. */
  tauxGermination: number | null;
  source: string | null;
  remarques: string | null;
}

export interface EspeceV2 {
  code: string | null;
  espece: string;
}

export interface SiteV2 {
  commune: string | null;
  site: string;
}

export interface ListesV2 {
  especes: EspeceV2[];
  communes: string[];
  sites: SiteV2[];
  clients: string[];
  collecteurs: string[];
  lieuxStockage: string[];
  destinations: string[];
  typesMouvement: string[];
  porteSur: string[];
  clotures: string[];
  motifs: string[];
  typesTest: string[];
}

/** Trois états (D-02) : un attribut illisible garde le texte lu, il ne bloque jamais l'ouverture. */
export type Attribut<T> =
  | { etat: 'renseigne'; valeur: T }
  | { etat: 'non_renseigne' }
  /** `formule` : la cellule porte une formule, l'app ne la réécrit jamais (D-08). */
  | { etat: 'illisible'; texte: string; formule?: true };

/** Une ligne de TabEspeces. Séparé de ListesV2 : l'empreinte v0.2.0 sérialise les listes en bloc (D-01, D-03). */
export interface AttributsEspece {
  ligne: number;
  code: string | null;
  espece: string;
  famille: Attribut<string>;
  port: Attribut<string>;
  endemisme: Attribut<string>;
  milieu: Attribut<string>;
  typeGraine: Attribut<string>;
  /** Mois entiers, strictement positifs. */
  dureeConservation: Attribut<number>;
  /** Grammes, strictement positifs. */
  seuilMinimal: Attribut<number>;
}

export interface ClasseurV2 {
  lots: LotV2[];
  mouvements: MouvementV2[];
  tests: TestV2[];
  listes: ListesV2;
  attributsEspeces: AttributsEspece[];
  schemas: Record<NomTableV2, SchemaTableGenerique>;
  premiereLigneLibre: Record<NomTableV2, number | null>;
}

/**
 * Clé de SPEC_V2 vers champ du modèle. Les colonnes calculées de TabStock n'y figurent pas :
 * leurs valeurs en cache ne sont jamais lues.
 */
export const CHAMP_DE_CLE: Record<NomTableV2, Readonly<Record<string, string>>> = {
  TabStock: {
    identifiant: 'identifiant',
    numeroLot: 'numeroLot',
    espece: 'espece',
    dateReception: 'dateReception',
    commune: 'commune',
    site: 'site',
    client: 'client',
    secondClient: 'secondClient',
    collecteur: 'collecteur',
    masseBrute: 'masseBruteG',
    masseTriee: 'masseTrieeG',
    dateTri: 'dateTri',
    nombreSacs: 'nombreSacs',
    lieuStockage: 'lieuStockage',
    ancienNumero: 'ancienNumero',
    cloture: 'cloture',
    motifCloture: 'motifCloture',
    fusionneDans: 'fusionneDans',
    dateCloture: 'dateCloture',
    clotureAnnulee: 'clotureAnnulee',
    remarques: 'remarques',
  },
  TabMouvements: {
    identifiant: 'identifiant',
    date: 'date',
    typeMouvement: 'typeMouvement',
    porteSur: 'porteSur',
    masse: 'masseG',
    destination: 'destination',
    remarques: 'remarques',
    numeroLotV1: 'numeroLotV1',
  },
  TabTests: {
    identifiant: 'identifiant',
    date: 'date',
    type: 'type',
    grainesParGramme: 'grainesParGramme',
    tauxGermination: 'tauxGermination',
    source: 'source',
    remarques: 'remarques',
  },
};
