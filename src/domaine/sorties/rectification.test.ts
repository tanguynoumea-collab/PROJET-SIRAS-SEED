import { describe, expect, it } from 'vitest';
import { formaterDate } from '../fiche/construireFiche';
import type { Sortie } from '../modele/types';
import {
  construireRectification,
  estRectification,
  marquerAnnulations,
  remarqueRectification,
} from './rectification';

const s = (
  ligne: number,
  numeroLot: string,
  dateSortie: number | null,
  poidsFourniG: number | null,
  remarques: string | null = null,
): Sortie => ({ ligne, numeroLot, dateSortie, poidsFourniG, destination: 'Pépinière', remarques });

describe('remarque et détection', () => {
  it('formate la remarque', () => {
    expect(remarqueRectification(46100)).toBe('Annule la sortie du ' + formaterDate(46100));
    expect(remarqueRectification(null)).toBe('Annule la sortie sans date');
  });
  it('reconnaît une rectification', () => {
    expect(
      estRectification({ poidsFourniG: -20, remarques: 'Annule la sortie du 18/03/2026' }),
    ).toBe(true);
    expect(
      estRectification({ poidsFourniG: 20, remarques: 'Annule la sortie du 18/03/2026' }),
    ).toBe(false);
    expect(estRectification({ poidsFourniG: -10, remarques: 'Rectification' })).toBe(false);
    expect(estRectification({ poidsFourniG: -3, remarques: 'Annule la sortie sans date' })).toBe(
      true,
    );
  });
});

describe('marquerAnnulations', () => {
  const base = [s(2, '265301', 46100, 20), s(4, '265301', 46102, -10, 'Rectification')];
  it('annulable et non annulable', () => {
    const e = marquerAnnulations(base);
    expect(e.get(2)).toBe('annulable');
    expect(e.get(4)).toBe('non_annulable');
  });
  it('annulée après rectification', () => {
    const e = marquerAnnulations([
      ...base,
      s(6, '265301', 46363, -20, remarqueRectification(46100)),
    ]);
    expect(e.get(2)).toBe('annulee');
    expect(e.get(6)).toBe('rectification');
  });
  it('sorties identiques : la plus petite ligne d’abord', () => {
    const e = marquerAnnulations([
      s(7, '265301', 46100, 20),
      s(8, '265301', 46100, 20),
      s(9, '265301', 46363, -20, remarqueRectification(46100)),
    ]);
    expect(e.get(7)).toBe('annulee');
    expect(e.get(8)).toBe('annulable');
  });
  it('poids nul ou null, sans date', () => {
    const e = marquerAnnulations([
      s(2, 'A', 1, null),
      s(3, 'A', 1, 0),
      s(4, 'A', null, 5),
      s(5, 'A', 46363, -5, remarqueRectification(null)),
    ]);
    expect(e.get(2)).toBe('non_annulable');
    expect(e.get(3)).toBe('non_annulable');
    expect(e.get(4)).toBe('annulee');
  });
  it('un autre lot ou un autre poids n’annule rien', () => {
    const e = marquerAnnulations([
      s(2, 'A', 46100, 20),
      s(3, 'B', 46363, -20, remarqueRectification(46100)),
      s(4, 'A', 46363, -15, remarqueRectification(46100)),
    ]);
    expect(e.get(2)).toBe('annulable');
  });
});

describe('construireRectification', () => {
  it('inverse le poids et reprend la destination', () => {
    expect(construireRectification(s(2, '265301', 46100, 20), 46363)).toEqual({
      numeroLot: '265301',
      dateSerie: 46363,
      poidsG: -20,
      destination: 'Pépinière',
      remarque: remarqueRectification(46100),
    });
  });
  it('refuse une sortie non annulable', () => {
    for (const p of [null, 0, -3]) {
      expect(() => construireRectification(s(2, 'A', 1, p), 2)).toThrow('Sortie non annulable.');
    }
  });
});
