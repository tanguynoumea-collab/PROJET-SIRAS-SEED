import { serieVersDateUtc } from './serie';

/** 'jj/mm/aaaa' en UTC. */
export function formaterDate(serie: number | null): string | null {
  if (serie == null) return null;
  const d = serieVersDateUtc(serie);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}
