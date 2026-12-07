// Lecture du poids tapé par l'utilisatrice (virgule française). Pur, sans DOM.

export const arrondirCentieme = (x: number): number => Math.round(x * 100) / 100;

/** Poids en grammes, arrondi au centième. Ni exponentielle, ni séparateur de milliers, ni signe. */
export function analyserPoids(texte: string): number | null {
  const t = texte.trim();
  if (!/^[0-9]+(?:[.,][0-9]+)?$/.test(t)) return null;
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? arrondirCentieme(n) : null;
}
