// Géométrie des planches de sachets : un sachet par lot, rangés par dizaines (plan de design 16.2).
export const LARGEUR = 6;
export const HAUTEUR = 10;
export const RAYON = 1;
export const CONTOUR = 1.2;
export const ECART = 2;
export const ECART_DIZAINE = 4;
export const PAR_LIGNE = 30;
export const ECART_LIGNES = 4;

export type EtatSachet = 'plein' | 'moitie' | 'vide';

export interface Sachet {
  x: number;
  y: number;
  etat: EtatSachet;
}

export interface Planche {
  sachets: Sachet[];
  largeur: number;
  hauteur: number;
}

/** Ordre fixe : disponibles, à trier, masse inconnue. Jamais de troncature. */
export function disposerSachets(
  disponibles: number,
  aTrier: number,
  masseInconnue: number,
): Planche {
  const total = disponibles + aTrier + masseInconnue;
  const sachets = Array.from({ length: total }, (_, i): Sachet => {
    const colonne = i % PAR_LIGNE;
    return {
      x: colonne * (LARGEUR + ECART) + Math.floor(colonne / 10) * ECART_DIZAINE,
      y: Math.floor(i / PAR_LIGNE) * (HAUTEUR + ECART_LIGNES),
      etat: i < disponibles ? 'plein' : i < disponibles + aTrier ? 'moitie' : 'vide',
    };
  });
  return {
    sachets,
    largeur: sachets.reduce((max, s) => Math.max(max, s.x + LARGEUR), 0),
    hauteur: sachets.reduce((max, s) => Math.max(max, s.y + HAUTEUR), 0),
  };
}
