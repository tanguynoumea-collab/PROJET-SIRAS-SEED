// Rectification d'une sortie (D-01) et détection des sorties déjà annulées (D-02).
// L'état « annulée » est DÉRIVÉ DU CLASSEUR : seule une ligne de l'Excel survit à un export,
// une restauration ou une ouverture dans Excel. Aucun état dans db.
// Limite connue : si la remarque d'une rectification est modifiée à la main dans Excel,
// le bouton « Annuler » réapparaît (échec en sûreté, aucune perte).
import { dateUtcVersSerie } from '../dates/serie';
import { formaterDate } from '../fiche/construireFiche';
import type { SerieExcel, Sortie } from '../modele/types';
import { arrondirCentieme } from './saisieSortie';
import type { LigneSortieAEcrire } from './valeurs';

export type EtatAnnulation = 'annulable' | 'annulee' | 'rectification' | 'non_annulable';

export const REMARQUE_SANS_DATE = 'Annule la sortie sans date';
const RE_RECTIFICATION = /^Annule la sortie (?:du ([0-9]{2})\/([0-9]{2})\/([0-9]{4})|sans date)$/;

export function remarqueRectification(dateSortie: SerieExcel | null): string {
  if (dateSortie == null) return REMARQUE_SANS_DATE;
  return `Annule la sortie du ${formaterDate(dateSortie) ?? ''}`;
}

export function estRectification(s: Pick<Sortie, 'poidsFourniG' | 'remarques'>): boolean {
  return (
    s.poidsFourniG != null &&
    s.poidsFourniG < 0 &&
    RE_RECTIFICATION.test((s.remarques ?? '').trim())
  );
}

/** Date visée par la remarque d'une rectification : série, null (« sans date »). */
function dateVisee(remarque: string | null): SerieExcel | null {
  const m = RE_RECTIFICATION.exec((remarque ?? '').trim());
  if (!m || m[1] === undefined) return null;
  return dateUtcVersSerie(new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]))));
}

export function marquerAnnulations(
  sorties: readonly Sortie[],
): ReadonlyMap<number, EtatAnnulation> {
  const etats = new Map<number, EtatAnnulation>();
  const positives: Sortie[] = [];
  const rectifications: Sortie[] = [];
  for (const s of sorties) {
    if (estRectification(s)) {
      etats.set(s.ligne, 'rectification');
      rectifications.push(s);
    } else if (s.poidsFourniG == null || s.poidsFourniG <= 0) {
      etats.set(s.ligne, 'non_annulable');
    } else {
      etats.set(s.ligne, 'annulable');
      positives.push(s);
    }
  }
  const tries = [...positives].sort((a, b) => a.ligne - b.ligne);
  const dejaPris = new Set<number>();
  const rectsTriees = [...rectifications].sort((a, b) => a.ligne - b.ligne);
  for (const r of rectsTriees) {
    const date = dateVisee(r.remarques);
    const cible = tries.find(
      (p) =>
        !dejaPris.has(p.ligne) &&
        p.numeroLot === r.numeroLot &&
        p.dateSortie === date &&
        Math.abs((p.poidsFourniG ?? 0) + (r.poidsFourniG ?? 0)) < 1e-9,
    );
    if (cible) {
      dejaPris.add(cible.ligne);
      etats.set(cible.ligne, 'annulee');
    }
  }
  return etats;
}

export function construireRectification(s: Sortie, aujourdhui: SerieExcel): LigneSortieAEcrire {
  if (s.poidsFourniG == null || s.poidsFourniG <= 0) throw new Error('Sortie non annulable.');
  return {
    numeroLot: s.numeroLot,
    dateSerie: aujourdhui,
    poidsG: arrondirCentieme(-s.poidsFourniG),
    destination: s.destination,
    remarque: remarqueRectification(s.dateSortie),
  };
}
