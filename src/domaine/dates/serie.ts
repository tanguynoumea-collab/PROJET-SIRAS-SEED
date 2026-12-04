import type { SerieExcel } from '../modele/types';

const JOUR_MS = 86_400_000;
const ORIGINE_1900 = Date.UTC(1899, 11, 30);

/** Date UTC (partie jour seulement) vers numéro de série Excel 1900. */
export function dateUtcVersSerie(d: Date): SerieExcel {
  return (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - ORIGINE_1900) / JOUR_MS;
}

/** Numéro de série Excel 1900 vers date UTC à minuit. */
export function serieVersDateUtc(s: SerieExcel): Date {
  return new Date(ORIGINE_1900 + Math.floor(s) * JOUR_MS);
}
