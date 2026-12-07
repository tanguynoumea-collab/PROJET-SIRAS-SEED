// Gabarit de la fiche CANVA1 : champs papier, zones relatives (cadrage au toucher) et bandeaux de lecture.
// Valeurs relevées sur le PDF CANVA1, à caler sur de vraies photos (item 03-D1).

export const NOMS_CHAMPS_PAPIER = [
  'espece',
  'numero_lot',
  'date_reception',
  'client',
  'commune',
  'site',
  'collecteur',
  'masse_brute',
  'masse_brute_unite',
  'nombre_sacs',
  'masse_triee',
  'masse_triee_unite',
  'remarques',
  'date_comptage',
  'resultat_comptage',
  'date_germination',
  'resultat_germination',
  'lieu_stockage',
] as const;

export type NomChampPapier = (typeof NOMS_CHAMPS_PAPIER)[number];

/** Rectangle relatif à la page, de 0 à 1. */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export type NomBandeau = 'gauche' | 'droite' | 'qualite' | 'haut' | 'page';

const r = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 });

const MASSE_BRUTE = r(0.545, 0.299, 0.92, 0.328);
const MASSE_TRIEE = r(0.545, 0.423, 0.92, 0.451);

/** Les unités kg/g partagent la zone de leur masse (cases cochées à côté du nombre). */
export const ZONES_FICHE: Readonly<Record<NomChampPapier, Rect>> = {
  espece: r(0.085, 0.095, 0.47, 0.125),
  numero_lot: r(0.088, 0.153, 0.468, 0.184),
  date_reception: r(0.085, 0.217, 0.462, 0.246),
  client: r(0.52, 0.041, 0.915, 0.101),
  commune: r(0.545, 0.171, 0.73, 0.202),
  site: r(0.735, 0.171, 0.92, 0.202),
  collecteur: r(0.545, 0.239, 0.92, 0.265),
  masse_brute: MASSE_BRUTE,
  masse_brute_unite: MASSE_BRUTE,
  nombre_sacs: r(0.545, 0.362, 0.92, 0.389),
  masse_triee: MASSE_TRIEE,
  masse_triee_unite: MASSE_TRIEE,
  remarques: r(0.085, 0.307, 0.47, 0.451),
  date_comptage: r(0.09, 0.568, 0.275, 0.598),
  resultat_comptage: r(0.283, 0.568, 0.467, 0.598),
  date_germination: r(0.547, 0.568, 0.73, 0.598),
  resultat_germination: r(0.738, 0.568, 0.923, 0.598),
  lieu_stockage: r(0.09, 0.635, 0.467, 0.664),
};

/** Bandeaux de lecture, chevauchement de 2 à 3 % sur les bords déjà inclus. */
export const BANDEAUX: Readonly<Record<NomBandeau, Rect>> = {
  gauche: r(0.04, 0.03, 0.52, 0.48),
  droite: r(0.5, 0.03, 0.96, 0.48),
  qualite: r(0.04, 0.49, 0.96, 0.7),
  haut: r(0.04, 0.03, 0.96, 0.48),
  page: r(0, 0, 1, 1),
};

/** Côté long maximal de la photo d'archive (D-07), à relever si le calage montre un manque. */
export const COTE_ARCHIVE_PX = 2000;
export const QUALITE_ARCHIVE = 0.82;
/** Au-delà, l'archive est réencodée aux qualités de repli (au plus deux essais, côté inchangé). */
export const OCTETS_ARCHIVE_MAX = 900_000;
export const QUALITES_REPLI_ARCHIVE: readonly number[] = [0.72, 0.62];
export const QUALITE_BANDEAU = 0.85;
export const MPX_BANDEAU = 1_000_000;
