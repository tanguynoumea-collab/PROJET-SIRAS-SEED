// Règle H2 (D-15) : année ISO + semaine ISO + rang max + 1. À valider par l'utilisatrice (item 01-D3).
import type { SerieExcel } from '../modele/types';
import { serieVersDateUtc } from '../dates/serie';
import { semaineIso } from './semaineIso';

export class ErreurRangEpuise extends Error {
  constructor(prefixe: string) {
    super(`Les 99 rangs de la semaine ${prefixe} sont déjà pris.`);
    this.name = 'ErreurRangEpuise';
  }
}

export function analyserNumeroLot(n: string): { aa: number; ss: number; ii: number } | null {
  if (!/^[0-9]{6}$/.test(n)) return null;
  const aa = Number(n.slice(0, 2));
  const ss = Number(n.slice(2, 4));
  const ii = Number(n.slice(4, 6));
  if (ss < 1 || ss > 53 || ii < 1 || ii > 99) return null;
  return { aa, ss, ii };
}

export function proposerNumeroLot(
  dateReception: SerieExcel,
  numerosExistants: readonly string[],
): string {
  const { annee, semaine } = semaineIso(serieVersDateUtc(dateReception));
  const aa = annee % 100;
  let max = 0;
  for (const n of numerosExistants) {
    const a = analyserNumeroLot(n);
    if (a && a.aa === aa && a.ss === semaine && a.ii > max) max = a.ii;
  }
  const prefixe = String(aa).padStart(2, '0') + String(semaine).padStart(2, '0');
  if (max + 1 > 99) throw new ErreurRangEpuise(prefixe);
  return prefixe + String(max + 1).padStart(2, '0');
}
