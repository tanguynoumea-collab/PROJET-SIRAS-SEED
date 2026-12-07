import { describe, expect, it } from 'vitest';
import { dateUtcVersSerie } from '../dates/serie';
import { analyserDateFiche, verifierDateReception, verifierDateSuivi } from './datesFiche';

const s = (a: number, m: number, j: number) => dateUtcVersSerie(new Date(Date.UTC(a, m - 1, j)));
const AUJ = new Date(Date.UTC(2026, 11, 7));

describe('analyserDateFiche', () => {
  it('lit les séparateurs courants', () => {
    for (const t of ['21/11/26', '21.11.2026', '21-11-26', '21 11 26']) {
      expect(analyserDateFiche(t).serie).toBe(s(2026, 11, 21));
    }
  });
  it('refuse une date impossible ou illisible', () => {
    expect(analyserDateFiche('31/02/2026').problemes[0]?.code).toBe('date_impossible');
    expect(analyserDateFiche('hier').problemes[0]?.code).toBe('date_illisible');
  });
  it('vide : rien', () => {
    expect(analyserDateFiche('')).toEqual({ serie: null, problemes: [] });
  });
});

describe('verifierDateReception', () => {
  it('ok, demain admis, après-demain refusé', () => {
    expect(verifierDateReception(s(2026, 11, 21), AUJ)).toEqual([]);
    expect(verifierDateReception(s(2026, 12, 8), AUJ)).toEqual([]);
    expect(verifierDateReception(s(2026, 12, 9), AUJ)[0]?.code).toBe('date_future');
  });
  it('avant 2016 : erreur ; plus de 12 mois : avertissement', () => {
    expect(verifierDateReception(s(2015, 12, 31), AUJ)[0]?.gravite).toBe('erreur');
    expect(verifierDateReception(s(2025, 11, 1), AUJ)[0]).toMatchObject({
      code: 'date_ancienne',
      gravite: 'avertissement',
    });
  });
});

describe('verifierDateSuivi', () => {
  it('avant la réception : erreur', () => {
    const p = verifierDateSuivi('dateComptage', s(2026, 11, 1), s(2026, 11, 21), AUJ);
    expect(p[0]?.code).toBe('avant_reception');
  });
  it('futur : erreur ; correct : rien', () => {
    expect(verifierDateSuivi('dateGermination', s(2027, 1, 1), s(2026, 11, 21), AUJ)[0]?.code).toBe(
      'date_future',
    );
    expect(verifierDateSuivi('dateGermination', s(2026, 12, 1), s(2026, 11, 21), AUJ)).toEqual([]);
  });
});
