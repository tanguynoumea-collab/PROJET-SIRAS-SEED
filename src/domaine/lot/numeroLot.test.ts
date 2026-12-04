import { describe, expect, it } from 'vitest';
import { dateUtcVersSerie } from '../dates/serie';
import { analyserNumeroLot, ErreurRangEpuise, proposerNumeroLot } from './numeroLot';
import { semaineIso } from './semaineIso';

const s = (a: number, m: number, j: number) => dateUtcVersSerie(new Date(Date.UTC(a, m - 1, j)));
const u = (a: number, m: number, j: number) => new Date(Date.UTC(a, m - 1, j));

describe('semaineIso', () => {
  it('gère les dates charnières', () => {
    expect(semaineIso(u(2020, 12, 31))).toEqual({ annee: 2020, semaine: 53 });
    expect(semaineIso(u(2024, 12, 30))).toEqual({ annee: 2025, semaine: 1 });
    expect(semaineIso(u(2026, 12, 28))).toEqual({ annee: 2026, semaine: 53 });
    expect(semaineIso(u(2027, 1, 1))).toEqual({ annee: 2026, semaine: 53 });
    expect(semaineIso(u(2027, 1, 3))).toEqual({ annee: 2026, semaine: 53 });
    expect(semaineIso(u(2027, 1, 4))).toEqual({ annee: 2027, semaine: 1 });
  });
});

describe('proposerNumeroLot', () => {
  it('démarre au rang 01', () => {
    expect(proposerNumeroLot(s(2024, 12, 30), [])).toBe('250101');
    expect(proposerNumeroLot(s(2020, 12, 31), [])).toBe('205301');
  });
  it('prend le rang max + 1, pas count + 1', () => {
    expect(proposerNumeroLot(s(2026, 12, 28), ['265301', '265303'])).toBe('265304');
  });
  it('garde le 2 janvier 2027 en semaine 53 de 2026', () => {
    expect(proposerNumeroLot(s(2027, 1, 2), ['265301'])).toBe('265302');
  });
  it('ignore les numéros hors format', () => {
    expect(proposerNumeroLot(s(2026, 12, 28), ['2653', '26 53 01', 'ABCDEF'])).toBe('265301');
  });
  it('lève ErreurRangEpuise au rang 99', () => {
    expect(() => proposerNumeroLot(s(2026, 12, 28), ['265399'])).toThrow(ErreurRangEpuise);
  });
});

describe('analyserNumeroLot', () => {
  it('analyse un numéro valide', () => {
    expect(analyserNumeroLot('265304')).toEqual({ aa: 26, ss: 53, ii: 4 });
  });
  it('refuse les numéros invalides', () => {
    expect(analyserNumeroLot('265400')).toBeNull();
    expect(analyserNumeroLot('2653')).toBeNull();
    expect(analyserNumeroLot('26530A')).toBeNull();
  });
});
