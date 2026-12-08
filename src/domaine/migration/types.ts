// Types de la transformation v1 vers plan v2 (phase 5, plan 05-05).
import { colonnesSaisie, tableV2 } from '../modele/colonnesV2';
import type { TypeMouvement } from '../stock/valeursV2';
import type { ValeurPlan } from './planV2';

export type CategorieMasse =
  | 'vide'
  | 'zero_avec_origine'
  | 'entame'
  | 'origine_inferieure'
  | 'origine_egale'
  | 'sans_origine'
  | 'zero_sans_origine'
  | 'negative';

export type CategorieAnomalieV2 =
  | 'masse_inconnue'
  | 'a_trier_historique'
  | 'masse_zero_sans_origine'
  | 'masse_reprise_remarque'
  | 'masse_origine_inferieure'
  | 'masse_negative'
  | 'restant_negatif'
  | 'identifiant_doublon'
  | 'identifiant_corrige'
  | 'numero_hors_format'
  | 'code_espece_absent'
  | 'espece_hors_liste'
  | 'alerte_remarque'
  | 'clotures_multiples'
  | 'fusion_destination_inconnue'
  | 'sortie_ambigue'
  | 'sortie_orpheline'
  | 'lieu_non_decoupe'
  | 'test_sans_date';

export const ORDRE_ANOMALIES_V2: readonly CategorieAnomalieV2[] = [
  'masse_inconnue',
  'a_trier_historique',
  'masse_zero_sans_origine',
  'masse_reprise_remarque',
  'masse_origine_inferieure',
  'masse_negative',
  'restant_negatif',
  'identifiant_doublon',
  'identifiant_corrige',
  'numero_hors_format',
  'code_espece_absent',
  'espece_hors_liste',
  'alerte_remarque',
  'clotures_multiples',
  'fusion_destination_inconnue',
  'sortie_ambigue',
  'sortie_orpheline',
  'lieu_non_decoupe',
  'test_sans_date',
];

export interface AnomalieV2 {
  categorie: CategorieAnomalieV2;
  feuilleV1: 'Stock' | 'Sorties';
  ligneV1: number;
  identifiant: string | null;
  numeroLot: string;
  valeurEnCause: string;
  detail: string;
  tranchee: boolean;
}

export type RaisonEcart =
  | 'masse_zero_sans_origine'
  | 'masse_reprise_remarque'
  | 'sortie_ambigue'
  | 'decision_masse'
  | 'decision_sortie';

export interface SuiviLot {
  ligneV1: number;
  numeroLot: string;
  identifiant: string;
  espece: string | null;
  categorieMasse: CategorieMasse;
  masseTrieeV1: number | null;
  masseOrigineG: number | null;
  masseTrieeV2: number | null;
  ajustementG: number | null;
  cloture: string | null;
  motifs: string[];
  raisonsEcart: RaisonEcart[];
}

export interface SuiviSortie {
  ligneV1: number;
  numeroLot: string;
  identifiant: string | null;
  type: TypeMouvement;
  regle: 'libelle' | 'decision';
}

export interface SuiviLieu {
  valeurV1: string;
  commune: string | null;
  site: string | null;
  regle: 'parentheses' | 'commune_seule' | 'decision' | 'vide';
  lots: number;
}

export interface SuiviMigration {
  dateInventaireSerie: number;
  question24: string;
  lots: SuiviLot[];
  sorties: SuiviSortie[];
  lieux: SuiviLieu[];
  comptes: Record<string, number>;
}

/** Clé = en-tête v2. */
export type LigneTable = Record<string, ValeurPlan>;

export type CodeErreurMigration = 'decision_inapplicable' | 'plan_invalide';

export class ErreurMigration extends Error {
  constructor(
    readonly code: CodeErreurMigration,
    message: string,
  ) {
    super(message);
    this.name = 'ErreurMigration';
  }
}

/** Ligne vide d'un tableau : toutes ses colonnes de saisie à null (en-têtes lus dans la spécification). */
export function ligneVide(table: string): LigneTable {
  const ligne: LigneTable = {};
  for (const c of colonnesSaisie(tableV2(table))) ligne[c.entete] = null;
  return ligne;
}

/** Pose une valeur par clé de colonne de la spécification (jamais par en-tête recopié). */
export function poser(ligne: LigneTable, table: string, cle: string, valeur: ValeurPlan): void {
  const c = colonnesSaisie(tableV2(table)).find((x) => x.cle === cle);
  if (c === undefined) throw new Error(`Colonne ${table}.${cle} absente de la spécification v2.`);
  ligne[c.entete] = valeur;
}

/** Lit une valeur par clé de colonne. */
export function lire(ligne: LigneTable, table: string, cle: string): ValeurPlan {
  const c = colonnesSaisie(tableV2(table)).find((x) => x.cle === cle);
  if (c === undefined) throw new Error(`Colonne ${table}.${cle} absente de la spécification v2.`);
  return ligne[c.entete] ?? null;
}
