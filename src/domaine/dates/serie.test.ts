import { describe, expect, it } from 'vitest';
import { dateUtcVersSerie, serieVersDateUtc } from './serie';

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
