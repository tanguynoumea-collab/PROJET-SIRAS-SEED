import { describe, expect, it, vi } from 'vitest';
import { analyserHash, useUiStore } from './uiStore';

describe('analyserHash', () => {
  it('#stock/l2802 ouvre la fiche de la ligne 2802', () => {
    expect(analyserHash('#stock/l2802')).toEqual({
      ecran: 'stock',
      ligneLot: 2802,
      ficheOuverte: null,
    });
  });
  it('#sorties/l2802 ouvre les sorties avec ce lot, #aide ouvre l’aide', () => {
    expect(analyserHash('#sorties/l2802')).toEqual({
      ecran: 'sorties',
      ligneLot: 2802,
      ficheOuverte: null,
    });
    expect(analyserHash('#aide')).toEqual({ ecran: 'aide', ligneLot: null, ficheOuverte: null });
    expect(analyserHash('#sorties')).toEqual({
      ecran: 'sorties',
      ligneLot: null,
      ficheOuverte: null,
    });
    expect(analyserHash('#sorties/lx').ecran).toBe('reception');
  });
  it('ouvrirSortie écrit l’adresse et pose le lot ; aller remet le lot à null', () => {
    vi.stubGlobal('location', { hash: '' });
    try {
      useUiStore.getState().ouvrirSortie(2802);
      expect(location.hash).toBe('sorties/l2802');
    } finally {
      vi.unstubAllGlobals();
    }
    expect(useUiStore.getState()).toMatchObject({ ecran: 'sorties', ligneLot: 2802 });
    useUiStore.getState().aller('sorties');
    expect(useUiStore.getState().ligneLot).toBeNull();
  });
  it('#stock sans lot', () => {
    expect(analyserHash('#stock')).toEqual({ ecran: 'stock', ligneLot: null, ficheOuverte: null });
  });
  it('adresse inconnue ou lot mal formé : retour à la réception', () => {
    expect(analyserHash('#stock/lx')).toEqual({
      ecran: 'reception',
      ligneLot: null,
      ficheOuverte: null,
    });
    expect(analyserHash('')).toEqual({ ecran: 'reception', ligneLot: null, ficheOuverte: null });
  });
  it('les autres écrans restent reconnus', () => {
    expect(analyserHash('#reglages').ecran).toBe('reglages');
  });
  it('#reception/f<id> ouvre une fiche de réception', () => {
    expect(analyserHash('#reception/fAbc12')).toEqual({
      ecran: 'reception',
      ficheOuverte: 'Abc12',
      ligneLot: null,
    });
  });
  it("ouvrirFiche écrit l'adresse, fermerFiche revient à #reception", () => {
    vi.stubGlobal('location', { hash: '' });
    try {
      useUiStore.getState().ouvrirFiche('Abc12');
      expect(location.hash).toBe('reception/fAbc12');
      expect(useUiStore.getState().ficheOuverte).toBe('Abc12');
      useUiStore.getState().fermerFiche();
      expect(location.hash).toBe('reception');
      expect(useUiStore.getState().ficheOuverte).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
