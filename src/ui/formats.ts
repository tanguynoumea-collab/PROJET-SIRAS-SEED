// Formats d'affichage partagés : milliers séparés, grammes en chiffres (D-22).
const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });

const estimation = new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 3 });

export function formaterNombre(n: number): string {
  return nombre.format(n);
}

export function formaterGrammes(g: number): string {
  return `${formaterNombre(g)} g`;
}

/** Trois chiffres significatifs : une estimation ne s'écrit pas à l'unité près. */
export function formaterEstimation(n: number): string {
  return estimation.format(n);
}

/** « 0 lot », « 1 lot », « 2 lots » : le pluriel commence à 2. */
export function pluriel(n: number, mot: string, motPluriel = `${mot}s`): string {
  return `${formaterNombre(n)} ${n >= 2 ? motPluriel : mot}`;
}
