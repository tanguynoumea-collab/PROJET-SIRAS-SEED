// Mesure de la lecture des fiches : taux de champs justes par champ (07.1 D-12, IA-102). Module pur.
import { CHAMPS_SAISIE, type ChampSaisie } from '../controles/types';

export const SEUIL_ALERTE = 0.95;

export interface PaireLecture {
  lue: Partial<Record<ChampSaisie, string>>;
  reference: Partial<Record<ChampSaisie, string>>;
}
export interface MesureChamp {
  justes: number;
  total: number;
  taux: number | null;
}
export interface ResultatMesure {
  fiches: number;
  parChamp: Record<ChampSaisie, MesureChamp>;
  global: number | null;
  champsSousSeuil: ChampSaisie[];
}

const NOMBRE = /^[0-9]+([.,][0-9]+)?$/;

function normaliser(v: string): string {
  return v.trim().toLowerCase().replace(/\s+/g, ' ');
}

function egaux(a: string | undefined, b: string): boolean {
  if (a === undefined) return false;
  const x = normaliser(a);
  const y = normaliser(b);
  if (NOMBRE.test(x) && NOMBRE.test(y)) {
    return Number(x.replace(',', '.')) === Number(y.replace(',', '.'));
  }
  return x === y;
}

export function comparerLectures(paires: readonly PaireLecture[]): ResultatMesure {
  const parChamp = {} as Record<ChampSaisie, MesureChamp>;
  let justesTotal = 0;
  let totalTotal = 0;
  const champsSousSeuil: ChampSaisie[] = [];
  for (const champ of CHAMPS_SAISIE) {
    let justes = 0;
    let total = 0;
    for (const p of paires) {
      const ref = p.reference[champ];
      if (ref === undefined) continue;
      total += 1;
      if (egaux(p.lue[champ], ref)) justes += 1;
    }
    const taux = total === 0 ? null : justes / total;
    parChamp[champ] = { justes, total, taux };
    justesTotal += justes;
    totalTotal += total;
    if (taux !== null && taux < SEUIL_ALERTE) champsSousSeuil.push(champ);
  }
  return {
    fiches: paires.length,
    parChamp,
    global: totalTotal === 0 ? null : justesTotal / totalTotal,
    champsSousSeuil,
  };
}
