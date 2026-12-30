// Contrat commun des gestes de vie du lot (tri, clôture, annulation de clôture, test).
// Pur : aucun DOM, aucun zip. Les écritures sont décrites ici et appliquées par le noyau
// d'écriture (plan 07-01) ; ce module ne l'importe pas.
import type { SerieExcel, ValeurCellule } from '../modele/types';
import type { ListesV2, NomTableV2 } from '../modele/typesV2';
import type { LotCalcule, VueBase } from '../stock/vueLots';

import type { ValeurAttendue } from '../xlsx/completerLigne';

export type { ValeurAttendue } from '../xlsx/completerLigne';

/** Complétion de cellules d'une ligne existante de TabStock. */
export interface CompletionGeste {
  identifiant: string;
  ligneAttendue: number;
  attendu: Readonly<Record<string, ValeurAttendue>>;
  valeurs: Readonly<Record<string, ValeurCellule>>;
}

/** Ajout d'une ligne dans un tableau (mouvement, test). */
export interface AjoutGeste {
  table: NomTableV2;
  valeurs: Readonly<Record<string, ValeurCellule>>;
}

export interface EcrituresGeste {
  completion: CompletionGeste | null;
  ajouts: readonly AjoutGeste[];
}

export type ChampGeste =
  'lot' | 'masse' | 'date' | 'cloture' | 'motif' | 'destination' | 'type' | 'valeur';

export type CodeProblemeGeste =
  | 'lot_introuvable'
  | 'lot_en_double'
  | 'statut_refuse'
  | 'deja_trie'
  | 'deja_cloture'
  | 'cloture_annulee'
  | 'non_cloture'
  | 'deja_annulee'
  | 'masse_invalide'
  | 'masse_superieure_brute'
  | 'date_absente'
  | 'date_future'
  | 'date_ancienne'
  | 'date_avant_reception'
  | 'date_avant_cloture'
  | 'date_tri_conservee'
  | 'cloture_absente'
  | 'motif_absent'
  | 'destination_vide'
  | 'destination_introuvable'
  | 'destination_en_double'
  | 'destination_identique'
  | 'destination_cloturee'
  | 'destination_sans_stock'
  | 'fusion_sans_stock'
  | 'mouvements_conserves'
  | 'type_test_absent'
  | 'valeur_invalide'
  | 'taux_hors_bornes'
  | 'test_en_double'
  | 'test_meme_date';

export interface ProblemeGeste {
  code: CodeProblemeGeste;
  champ: ChampGeste;
  gravite: 'erreur' | 'avertissement';
  message: string;
}

export interface ContexteGeste {
  vue: VueBase;
  listes: ListesV2;
  aujourdhui: SerieExcel;
}

export interface ResultatGeste {
  pret: boolean;
  problemes: ProblemeGeste[];
  lot: LotCalcule | null;
  ecritures: EcrituresGeste | null;
  recapitulatif: string | null;
  statutApres: string | null;
}

export interface SaisieTri {
  lot: string;
  masseTexte: string;
  dateSerie: SerieExcel | null;
}

export type ClotureSaisie = 'Éliminé' | 'Fusionné' | 'Introuvable';

export interface SaisieCloture {
  lot: string;
  cloture: ClotureSaisie | '';
  motif: string;
  destination: string;
  dateSerie: SerieExcel | null;
}

export interface SaisieAnnulationCloture {
  lot: string;
  dateSerie: SerieExcel | null;
}

export interface SaisieTest {
  lot: string;
  type: 'comptage' | 'germination' | '';
  dateSerie: SerieExcel | null;
  valeurTexte: string;
}

export const MESSAGES_GESTE = {
  lotIntrouvable: (id: string) => `Aucun lot ${id}`,
  lotEnDouble: 'Cet identifiant est porté par plusieurs lots : le geste ne peut pas être rattaché.',
  dejaTrie: 'Ce lot a déjà une masse triée : corrigez-la par un ajustement',
  statutTri: (statut: string) => `Ce lot est ${statut} : le tri ne peut pas être enregistré.`,
  masse: 'Indiquez une masse triée en grammes supérieure à 0.',
  masseSuperieureBrute: (brute: string) =>
    `La masse triée dépasse la masse brute (${brute} g) : vérifiez-la.`,
  dateTriConservee: (d: string) => `La date de tri déjà enregistrée (${d}) est conservée.`,
  dateAbsente: 'Indiquez la date.',
  dateFuture: 'La date est dans le futur.',
  dateAncienne: 'La date est très ancienne : vérifiez-la.',
  avantReception: 'Cette date est avant la réception du lot.',
  // Clôture
  dejaCloture: (statut: string) => `Ce lot est déjà clôturé (${statut}).`,
  clotureAnnulee: 'Cette clôture a été annulée. Pour clôturer à nouveau ce lot, demandez à Tanguy.',
  clotureAbsente: 'Choisissez la clôture.',
  motifElimination: "Choisissez le motif de l'élimination.",
  destinationVide: 'Indiquez le lot de destination.',
  destinationEnDouble: 'Cet identifiant de destination est porté par plusieurs lots.',
  destinationIdentique: 'Un lot ne peut pas être fusionné dans lui-même.',
  destinationCloturee: (id: string, statut: string) =>
    `Le lot ${id} est clôturé (${statut}) : il ne peut pas recevoir de fusion.`,
  destinationSansStock: (id: string) =>
    `Le lot ${id} n'a pas de masse triée : enregistrez d'abord son tri.`,
  fusionSansStock:
    "Seul un lot Disponible peut être fusionné : ce lot n'a pas de stock trié à transférer.",
  recapElimination: (g: string) => `${g} g restants partiront avec la clôture`,
  recapFusion: (g: string, id: string) => `${g} g seront ajoutés au lot ${id}`,
  // Annulation de clôture et test
  nonCloture: "Ce lot n'est pas clôturé.",
  dejaAnnulee: 'Cette clôture est déjà annulée.',
  avantCloture: 'Cette date est avant la clôture du lot.',
  mouvementsConserves:
    'Les mouvements écrits à la clôture restent : corrigez la masse par un ajustement si besoin.',
  typeTest: 'Choisissez le type de test.',
  grainesParGramme: 'Indiquez le nombre de graines par gramme, supérieur à 0.',
  taux: 'Indiquez un taux de germination entre 0 et 100 %.',
  testEnDouble: 'Ce test est déjà enregistré pour ce lot à cette date.',
  testMemeDate:
    'Un autre test du même type porte cette date : à date égale, les calculs gardent le premier saisi.',
  statutTest: (statut: string) =>
    `Ce lot est clôturé (${statut}) : annulez la clôture avant de saisir un test.`,
} as const;
