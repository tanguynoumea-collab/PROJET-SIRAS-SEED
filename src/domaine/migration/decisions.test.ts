import { describe, expect, it } from 'vitest';
import { serieDepuisIso } from '../dates/serie';
import { chargerDecisions, ErreurDecisions } from './decisions';

const base = { version: 1, dateInventaire: '2026-10-15' };
const charger = (o: unknown) => chargerDecisions(JSON.stringify(o));
const code = (o: unknown): string | null => {
  try {
    charger(o);
    return null;
  } catch (e) {
    return e instanceof ErreurDecisions ? e.code : 'autre';
  }
};

describe('chargerDecisions', () => {
  it('valeurs par défaut', () => {
    const d = charger(base);
    expect(d.identifiants).toEqual([]);
    expect(d.massesInconnues).toEqual([]);
    expect(d.sorties).toEqual([]);
    expect(d.lieux).toEqual([]);
    expect(d.question24).toBe('en_attente');
    expect(d.dateInventaireSerie).toBe(serieDepuisIso('2026-10-15'));
  });

  it('json invalide', () => {
    expect(() => chargerDecisions('{')).toThrowError(
      expect.objectContaining({ code: 'json_invalide' }),
    );
  });

  it('schéma strict', () => {
    expect(code({ ...base, inconnu: 1 })).toBe('schema_invalide');
    expect(code({ ...base, dateInventaire: '15/10/2026' })).toBe('schema_invalide');
    expect(code({ ...base, dateInventaire: '2026-02-30' })).toBe('schema_invalide');
    expect(() => charger({ ...base, dateInventaire: '2026-02-30' })).toThrowError(/dateInventaire/);
  });

  it('identifiant tranché invalide avec la raison', () => {
    const e = { ligneV1: 2, numeroLot: '260101', identifiant: 'TST*1' };
    expect(code({ ...base, identifiants: [e] })).toBe('schema_invalide');
    expect(() => charger({ ...base, identifiants: [e] })).toThrowError(/caractere_interdit/);
    expect(code({ ...base, identifiants: [{ ...e, identifiant: '260101' }] })).toBe(
      'schema_invalide',
    );
    expect(code({ ...base, identifiants: [{ ...e, identifiant: 'TST-260101' }] })).toBeNull();
  });

  it('doublons', () => {
    const i = { ligneV1: 2, numeroLot: '260101', identifiant: 'TST-1' };
    expect(code({ ...base, identifiants: [i, { ...i, identifiant: 'TST-2' }] })).toBe(
      'decision_en_double',
    );
    expect(code({ ...base, identifiants: [i, { ...i, ligneV1: 3, identifiant: 'tst-1' }] })).toBe(
      'decision_en_double',
    );
    const m = { ligneV1: 2, numeroLot: '260101', masseTrieeG: 5 };
    expect(code({ ...base, massesInconnues: [m, m] })).toBe('decision_en_double');
    const s = { ligneV1: 2, numeroLot: '260101' };
    expect(code({ ...base, sorties: [s, s] })).toBe('decision_en_double');
    const l = { valeurV1: 'Lieu fictif', commune: 'Commune', site: null };
    expect(code({ ...base, lieux: [l, l] })).toBe('decision_en_double');
    expect(() => charger({ ...base, lieux: [l, l] })).toThrowError(/Lieu fictif/);
  });

  it('valeurs hors énumération', () => {
    const s = { ligneV1: 2, numeroLot: '260101' };
    expect(code({ ...base, sorties: [{ ...s, type: 'vol' }] })).toBe('schema_invalide');
    expect(code({ ...base, sorties: [{ ...s, type: 'vente' }] })).toBeNull();
    const m = { ...s, masseTrieeG: 5 };
    expect(code({ ...base, massesInconnues: [{ ...m, cloture: 'Perdu' }] })).toBe(
      'schema_invalide',
    );
    expect(code({ ...base, massesInconnues: [{ ...m, masseTrieeG: -1 }] })).toBe('schema_invalide');
  });
});
