// Plan de découpe d'une photo de fiche selon le nombre d'images permis par sample.limits().
import { tailleBandeau } from '../image/echelle';
import { BANDEAUX, MPX_BANDEAU, type NomBandeau } from './gabarit';

export type ModeLecture = 'bandeaux' | 'page';
export const MODE_LECTURE_DEFAUT: ModeLecture = 'bandeaux';

export interface DecoupeImage {
  nom: NomBandeau;
  source: { x: number; y: number; largeur: number; hauteur: number };
  sortie: { largeur: number; hauteur: number };
}

function noms(maxCount: number | null, mode: ModeLecture): NomBandeau[] {
  if (maxCount === null || !Number.isFinite(maxCount) || maxCount < 1) return [];
  if (mode === 'page' || maxCount === 1) return ['page'];
  if (maxCount === 2) return ['haut', 'qualite'];
  if (maxCount === 3) return ['gauche', 'droite', 'qualite'];
  return ['gauche', 'droite', 'qualite', 'page'];
}

export function planDecoupe(
  largeur: number,
  hauteur: number,
  maxCount: number | null,
  mode: ModeLecture = MODE_LECTURE_DEFAUT,
): DecoupeImage[] {
  if (!(largeur >= 1) || !(hauteur >= 1)) return [];
  return noms(maxCount, mode).map((nom) => {
    const rect = BANDEAUX[nom];
    const x = Math.min(largeur - 1, Math.max(0, Math.round(rect.x0 * largeur)));
    const y = Math.min(hauteur - 1, Math.max(0, Math.round(rect.y0 * hauteur)));
    const x1 = Math.min(largeur, Math.max(x + 1, Math.round(rect.x1 * largeur)));
    const y1 = Math.min(hauteur, Math.max(y + 1, Math.round(rect.y1 * hauteur)));
    const source = { x, y, largeur: x1 - x, hauteur: y1 - y };
    return { nom, source, sortie: tailleBandeau(source.largeur, source.hauteur, MPX_BANDEAU) };
  });
}
