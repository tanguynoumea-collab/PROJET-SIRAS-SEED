import { describe, expect, it } from 'vitest';
import {
  dateUtcVersSerie,
  isoDepuisSerie,
  serieDepuisIso,
  serieDuJourLocal,
  serieVersDateUtc,
} from './serie';

describe('série Excel 1900', () => {
  it('convertit les repères connus', () => {
    expect(dateUtcVersSerie(new Date(Date.UTC(1970, 0, 1)))).toBe(25569);
    expect(dateUtcVersSerie(new Date(Date.UTC(2026, 11, 4)))).toBe(46360);
  });
  it('fait l’aller-retour', () => {
    for (const d of [Date.UTC(2020, 1, 29), Date.UTC(2026, 11, 31), Date.UTC(2027, 0, 1)]) {
      expect(serieVersDateUtc(dateUtcVersSerie(new Date(d))).getTime()).toBe(d);
    }
  });
});

describe('dates de saisie', () => {
  it('série du jour local', () => {
    expect(serieDuJourLocal(new Date(2026, 11, 7, 8, 30))).toBe(46363);
    expect(serieDuJourLocal(new Date(2026, 11, 7, 23, 59))).toBe(46363);
  });
  it('lit une date ISO stricte', () => {
    expect(serieDepuisIso('2026-12-07')).toBe(46363);
    for (const t of ['2026-02-30', '07/12/2026', '', '2026-1-7'])
      expect(serieDepuisIso(t)).toBeNull();
  });
  it('aller-retour ISO', () => {
    expect(isoDepuisSerie(46363)).toBe('2026-12-07');
    for (const s of [46022, 46363, 46388]) expect(serieDepuisIso(isoDepuisSerie(s))).toBe(s);
  });
});
