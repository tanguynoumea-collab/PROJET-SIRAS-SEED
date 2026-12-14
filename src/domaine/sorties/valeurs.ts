import { ENTETES_SORTIES } from '../modele/colonnes';
import type { SerieExcel, ValeurCellule } from '../modele/types';
import { arrondirCentieme } from '../mouvements/masse';

export interface LigneSortieAEcrire {
  numeroLot: string;
  dateSerie: SerieExcel;
  poidsG: number;
  destination: string | null;
  remarque: string | null;
}

/** Cellules de saisie A à E de TabSorties. Jamais de clé pour les colonnes calculées ou libres. */
export function valeursLigneSortie(l: LigneSortieAEcrire): Record<string, ValeurCellule> {
  const v: Record<string, ValeurCellule> = {
    [ENTETES_SORTIES.numeroLot]: { type: 'texte', valeur: l.numeroLot },
    [ENTETES_SORTIES.dateSortie]: { type: 'date', serie: l.dateSerie },
    [ENTETES_SORTIES.poidsFourni]: { type: 'nombre', valeur: arrondirCentieme(l.poidsG) },
  };
  if (l.destination !== null && l.destination.trim() !== '') {
    v[ENTETES_SORTIES.destination] = { type: 'texte', valeur: l.destination.trim() };
  }
  if (l.remarque !== null && l.remarque.trim() !== '') {
    v[ENTETES_SORTIES.remarques] = { type: 'texte', valeur: l.remarque.trim() };
  }
  return v;
}
