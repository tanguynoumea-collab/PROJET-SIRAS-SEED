import { describe, expect, it } from 'vitest';
import { CHAMPS_SAISIE } from '../controles/types';
import { comparerLectures, SEUIL_ALERTE, type PaireLecture } from './mesureLecture';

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

  it('case vide, valeur inventée : comptée fausse (IA-106)', () => {
    const r = comparerLectures([
      { lue: { remarques: 'Graines humides' }, reference: { remarques: '' } },
      { lue: { remarques: '' }, reference: { remarques: '' } },
      { lue: {}, reference: { remarques: '  ' } },
    ]);
    expect(r.parChamp.remarques).toEqual({ justes: 2, total: 3, taux: 2 / 3 });
    expect(r.casesVides).toEqual({ total: 3, inventees: 1 });
    expect(r.champsSousSeuil).toEqual(['remarques']);
  });

  it('signale les références sans toutes les clés', () => {
    const complete = Object.fromEntries(
      CHAMPS_SAISIE.map((c) => [c, '']),
    ) as PaireLecture['reference'];
    const r = comparerLectures([
      { lue: {}, reference: complete },
      { lue: {}, reference: { espece: 'X' } },
    ]);
    expect(r.referencesIncompletes).toBe(1);
    expect(r.casesVides).toEqual({ total: CHAMPS_SAISIE.length, inventees: 0 });
  });

  it('sans paire : global nul', () => {
    expect(comparerLectures([]).global).toBeNull();
  });
});
