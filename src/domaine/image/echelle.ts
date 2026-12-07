// Arithmétique d'image pure : jamais d'agrandissement, jamais moins de 1 px.

export const MPX_CIBLE = 1_000_000;

/** Facteur de réduction pour que le côté long ne dépasse pas `coteMax` (au plus 1). */
export function calculerEchelle(l: number, h: number, coteMax: number): number {
  const long = Math.max(l, h);
  if (!(long > 0) || !(coteMax > 0)) return 1;
  return Math.min(1, coteMax / long);
}

/** Taille de sortie d'un bandeau source wSrc x hSrc : environ `cible` pixels, jamais plus que la source. */
export function tailleBandeau(
  wSrc: number,
  hSrc: number,
  cible: number = MPX_CIBLE,
): { largeur: number; hauteur: number } {
  const aire = wSrc * hSrc;
  const echelle = aire > 0 ? Math.min(1, Math.sqrt(cible / aire)) : 1;
  return {
    largeur: Math.max(1, Math.round(wSrc * echelle)),
    hauteur: Math.max(1, Math.round(hSrc * echelle)),
  };
}
