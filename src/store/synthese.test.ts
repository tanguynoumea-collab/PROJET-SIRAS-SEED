// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { classeurV2, etatPretV2, lotV2 } from '../../tests/fabriques/baseDeTestV2';
import { calculerSynthese } from '../domaine/stock/syntheseStock';
import { calculerVue } from '../domaine/stock/vueLots';
import { baseStore } from './baseStore';
import { obtenirSynthese, useSynthese } from './synthese';

vi.mock('../domaine/stock/syntheseStock', async (importOriginal) => {
  const original = await importOriginal<typeof import('../domaine/stock/syntheseStock')>();
  return { ...original, calculerSynthese: vi.fn(original.calculerSynthese) };
});

const calcul = vi.mocked(calculerSynthese);
const JOUR = 46386;
const nouvelleVue = () => calculerVue(classeurV2([lotV2(2)]));

afterEach(() => {
  cleanup();
  calcul.mockClear();
  baseStore.setState({ etat: { statut: 'chargement' } });
});

describe('obtenirSynthese : une seule entrée, clé (vue, jour) (D-06)', () => {
  it('même vue, même jour : même référence, un seul calcul', () => {
    const vue = nouvelleVue();
    const premiere = obtenirSynthese(vue, [], JOUR);
    expect(obtenirSynthese(vue, [], JOUR)).toBe(premiere);
    expect(calcul).toHaveBeenCalledTimes(1);
  });

  it('même vue, jour suivant : nouveau calcul', () => {
    const vue = nouvelleVue();
    const premiere = obtenirSynthese(vue, [], JOUR);
    expect(obtenirSynthese(vue, [], JOUR + 1)).not.toBe(premiere);
    expect(calcul).toHaveBeenCalledTimes(2);
  });

  it('nouvelle vue, même jour : nouveau calcul', () => {
    const premiere = obtenirSynthese(nouvelleVue(), [], JOUR);
    expect(obtenirSynthese(nouvelleVue(), [], JOUR)).not.toBe(premiere);
    expect(calcul).toHaveBeenCalledTimes(2);
  });

  it('revenir à la première vue après une autre : nouveau calcul, rien ne s’accumule', () => {
    const a = nouvelleVue();
    const b = nouvelleVue();
    obtenirSynthese(a, [], JOUR);
    obtenirSynthese(b, [], JOUR);
    obtenirSynthese(a, [], JOUR);
    expect(calcul).toHaveBeenCalledTimes(3);
  });
});

describe('useSynthese', () => {
  it('base non prête : null, aucun calcul', () => {
    const { result } = renderHook(() => useSynthese());
    expect(result.current).toBeNull();
    expect(calcul).not.toHaveBeenCalled();
  });

  it('base prête : la synthèse, sans recalcul au retour sur l’écran', () => {
    baseStore.setState({ etat: etatPretV2(classeurV2([lotV2(2)])) });
    const premier = renderHook(() => useSynthese());
    const synthese = premier.result.current;
    expect(synthese?.stock.ok).toBe(true);
    premier.unmount();
    expect(renderHook(() => useSynthese()).result.current).toBe(synthese);
    expect(calcul).toHaveBeenCalledTimes(1);
  });
});
