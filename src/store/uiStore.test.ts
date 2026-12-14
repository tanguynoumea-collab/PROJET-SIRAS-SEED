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
  it('ouvrirSortie pose brutDemande ; les autres navigations le remettent à false', () => {
    vi.stubGlobal('location', { hash: '' });
    try {
      const ui = useUiStore.getState();
      ui.ouvrirSortie(12, undefined, true);
      expect(useUiStore.getState().brutDemande).toBe(true);
      ui.ouvrirSortie(12);
      expect(useUiStore.getState().brutDemande).toBe(false);
      for (const sortir of [
        () => ui.aller('stock'),
        () => ui.ouvrirLot(3),
        () => ui.fermerLot(),
        () => ui.ouvrirFiche('abc'),
        () => ui.fermerFiche(),
        () => ui.filtrerStock(null),
      ]) {
        ui.ouvrirSortie(12, undefined, true);
        sortir();
        expect(useUiStore.getState().brutDemande).toBe(false);
      }
    } finally {
      vi.unstubAllGlobals();
    }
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

describe('uiStore : filtre et type demandé', () => {
  it('filtrerStock pose et efface le filtre ; ouvrirSortie porte le type', () => {
    vi.stubGlobal('location', { hash: '' });
    try {
      useUiStore.getState().filtrerStock('À trier');
      expect(location.hash).toBe('stock');
      expect(useUiStore.getState()).toMatchObject({
        ecran: 'stock',
        ligneLot: null,
        filtreStatut: 'À trier',
      });
      useUiStore.getState().aller('sorties');
      expect(useUiStore.getState().filtreStatut).toBe('À trier');
      useUiStore.getState().filtrerStock(null);
      expect(useUiStore.getState().filtreStatut).toBeNull();
      useUiStore.getState().ouvrirSortie(12, "ajustement d'inventaire");
      expect(useUiStore.getState()).toMatchObject({
        ecran: 'sorties',
        ligneLot: 12,
        typeMouvementDemande: "ajustement d'inventaire",
      });
      useUiStore.getState().ouvrirSortie(12);
      expect(useUiStore.getState().typeMouvementDemande).toBeNull();
      useUiStore.getState().ouvrirSortie(12, "ajustement d'inventaire");
      useUiStore.getState().aller('sorties');
      expect(useUiStore.getState().typeMouvementDemande).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
