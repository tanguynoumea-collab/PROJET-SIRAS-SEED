// Arithmétique en mois calendaires sur les séries Excel (D-10, D-12). Pure : aucune lecture de l'heure.
import type { SerieExcel } from '../modele/types';
import { dateUtcVersSerie, serieVersDateUtc } from './serie';

/** Série décalée de n mois, le jour borné au dernier jour du mois d'arrivée. */
export function ajouterMois(serie: SerieExcel, n: number): SerieExcel {
  const d = serieVersDateUtc(serie);
  const annee = d.getUTCFullYear();
  const mois = d.getUTCMonth() + n;
  const dernierJour = new Date(Date.UTC(annee, mois + 1, 0)).getUTCDate();
  return dateUtcVersSerie(new Date(Date.UTC(annee, mois, Math.min(d.getUTCDate(), dernierJour))));
}

/**
 * Plus grand n >= 0 tel que ajouterMois(debut, n) <= fin. Toujours calculé depuis `debut` :
 * de proche en proche, le 31 se perdrait.
 */
export function moisEcoules(debut: SerieExcel, fin: SerieExcel): number {
  const jourFin = Math.floor(fin);
  if (jourFin < Math.floor(debut)) return 0;
  const d = serieVersDateUtc(debut);
  const f = serieVersDateUtc(fin);
  const n = (f.getUTCFullYear() - d.getUTCFullYear()) * 12 + f.getUTCMonth() - d.getUTCMonth();
  return ajouterMois(debut, n) > jourFin ? n - 1 : n;
}

/** Mois écoulés avec la fraction du mois en cours ; entier le jour anniversaire. */
export function moisEcoulesExacts(debut: SerieExcel, fin: SerieExcel): number {
  const jourFin = Math.floor(fin);
  if (jourFin < Math.floor(debut)) return 0;
  const n = moisEcoules(debut, fin);
  const a = ajouterMois(debut, n);
  const b = ajouterMois(debut, n + 1);
  return n + (jourFin - a) / (b - a);
}
