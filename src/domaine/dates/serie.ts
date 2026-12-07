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

/** Série du jour LOCAL de d (Nouméa = UTC+11 : ne jamais passer par getUTC*). */
export function serieDuJourLocal(d: Date): SerieExcel {
  return dateUtcVersSerie(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
}

/** 'AAAA-MM-JJ' (champ date HTML) vers série, null si le format ou le jour est invalide. */
export function serieDepuisIso(texte: string): SerieExcel | null {
  const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(texte);
  if (!m) return null;
  const a = Number(m[1]);
  const mo = Number(m[2]);
  const j = Number(m[3]);
  const d = new Date(Date.UTC(a, mo - 1, j));
  if (d.getUTCFullYear() !== a || d.getUTCMonth() !== mo - 1 || d.getUTCDate() !== j) return null;
  return dateUtcVersSerie(d);
}

/** Série vers 'AAAA-MM-JJ'. */
export function isoDepuisSerie(s: SerieExcel): string {
  const d = serieVersDateUtc(s);
  const p = (n: number, l = 2): string => String(n).padStart(l, '0');
  return `${p(d.getUTCFullYear(), 4)}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}
