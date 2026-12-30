// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { serieDepuisIso } from '../domaine/dates/serie';
import { useJourLocal } from '../store/jourLocal';
import { formaterEstimation, formaterGrammes, formaterNombre, pluriel } from './formats';

const espaces = (s: string): string => s.replace(/\s/g, ' ');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('formats', () => {
  it('sépare les milliers', () => {
    expect(espaces(formaterNombre(2801))).toBe('2 801');
    expect(espaces(formaterGrammes(1128.5))).toBe('1 128,5 g');
    expect(espaces(formaterGrammes(0.12349))).toBe('0,123 g');
  });

  it('arrondit une estimation à trois chiffres significatifs', () => {
    expect(espaces(formaterEstimation(819543))).toBe('820 000');
    expect(espaces(formaterEstimation(9700))).toBe('9 700');
    expect(formaterEstimation(87)).toBe('87');
    expect(formaterEstimation(0)).toBe('0');
  });

  it('accorde au pluriel à partir de 2', () => {
    expect(pluriel(0, 'lot')).toBe('0 lot');
    expect(pluriel(1, 'lot')).toBe('1 lot');
    expect(espaces(pluriel(2801, 'lot'))).toBe('2 801 lots');
    expect(pluriel(3, 'lot à trier', 'lots à trier')).toBe('3 lots à trier');
  });
});

describe('useJourLocal', () => {
  it('rend le jour local et se met à jour au retour sur l’onglet après minuit', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    // Heure locale : le résultat ne dépend pas du fuseau du poste.
    vi.setSystemTime(new Date(2026, 11, 30, 23, 59));
    const { result } = renderHook(() => useJourLocal());
    expect(result.current).toBe(serieDepuisIso('2026-12-30'));
    vi.setSystemTime(new Date(2026, 11, 31, 0, 1));
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(result.current).toBe(serieDepuisIso('2026-12-31'));
    vi.setSystemTime(new Date(2027, 0, 1, 8, 0));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current).toBe(serieDepuisIso('2027-01-01'));
  });
});
