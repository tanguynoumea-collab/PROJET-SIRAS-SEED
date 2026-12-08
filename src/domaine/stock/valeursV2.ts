// Valeurs fixes du format v2 (phase 5, D-12, D-13, D-21).

export const CLOTURES = ['Éliminé', 'Fusionné', 'Introuvable', 'Épuisé (historique)'] as const;
export type Cloture = (typeof CLOTURES)[number];

export const STATUTS_CALCULES = ['À trier', 'Disponible', 'Épuisé', 'Masse inconnue'] as const;
export type StatutCalcule = (typeof STATUTS_CALCULES)[number];

export const TYPES_MOUVEMENT = [
  'sortie chantier',
  'semis pépinière',
  'vente',
  'élimination',
  "ajustement d'inventaire",
  'fusion sortie',
  'fusion entrée',
] as const;
export type TypeMouvement = (typeof TYPES_MOUVEMENT)[number];

export const PORTE_SUR = ['trié', 'brut'] as const;
export type PorteSur = (typeof PORTE_SUR)[number];

export const MOTIFS_CLOTURE = [
  'Graines immatures',
  'Graines parasitées',
  "Éliminé à l'inventaire",
  'Autre',
] as const;
export type MotifCloture = (typeof MOTIFS_CLOTURE)[number];

export const TYPES_TEST = ['comptage', 'germination'] as const;
export type TypeTest = (typeof TYPES_TEST)[number];

/** Libellé des ajustements créés par la migration (D-14). */
export const LIBELLE_REPRISE_HISTORIQUE = 'reprise historique';
