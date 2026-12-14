import { describe, expect, it } from 'vitest';
import { comparerLectures, SEUIL_ALERTE } from './mesureLecture';

describe('comparerLectures', () => {
  it('ignore casse et espaces, compte les erreurs', () => {
    const r = comparerLectures([
      {
        lue: { espece: 'Acacia spirorbis', nombreSacs: '3' },
        reference: { espece: 'acacia  spirorbis', nombreSacs: '4' },
      },
    ]);
    expect(r.parChamp.espece).toEqual({ justes: 1, total: 1, taux: 1 });
    expect(r.parChamp.nombreSacs).toEqual({ justes: 0, total: 1, taux: 0 });
    expect(r.champsSousSeuil).toEqual(['nombreSacs']);
    expect(r.global).toBe(0.5);
    expect(SEUIL_ALERTE).toBe(0.95);
  });

  it('champ absent de la référence non compté ; absent de la lecture faux', () => {
    const r = comparerLectures([{ lue: { client: 'X' }, reference: { site: 'S' } }]);
    expect(r.parChamp.client).toEqual({ justes: 0, total: 0, taux: null });
    expect(r.parChamp.site).toEqual({ justes: 0, total: 1, taux: 0 });
  });

  it('compare les nombres numériquement', () => {
    const r = comparerLectures([
      {
        lue: { masseBrute: '1,5', grainesParGramme: '0120' },
        reference: { masseBrute: '1.5', grainesParGramme: '120' },
      },
    ]);
    expect(r.parChamp.masseBrute.taux).toBe(1);
    expect(r.parChamp.grainesParGramme.taux).toBe(1);
    expect(r.champsSousSeuil).toEqual([]);
  });

  it('sans paire : global nul', () => {
    expect(comparerLectures([]).global).toBeNull();
  });
});
