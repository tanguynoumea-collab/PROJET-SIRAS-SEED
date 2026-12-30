import { describe, expect, it, vi } from 'vitest';
import { analyserHash, useUiStore } from './uiStore';

describe('analyserHash', () => {
  it('#stock/l2802 ouvre la fiche de la ligne 2802', () => {
    expect(analyserHash('#stock/l2802')).toEqual({
      ecran: 'stock',
      ligneLot: 2802,
      ficheOuverte: null,
      ligneEspece: null,
    });
  });
  it('#sorties/l2802 ouvre les sorties avec ce lot, #aide ouvre l’aide', () => {
    expect(analyserHash('#sorties/l2802')).toEqual({
      ecran: 'sorties',
      ligneLot: 2802,
      ficheOuverte: null,
      ligneEspece: null,
    });
    expect(analyserHash('#aide')).toEqual({
      ecran: 'aide',
      ligneLot: null,
      ficheOuverte: null,
      ligneEspece: null,
    });
    expect(analyserHash('#sorties')).toEqual({
      ecran: 'sorties',
      ligneLot: null,
      ficheOuverte: null,
      ligneEspece: null,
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
        () => ui.filtrerStock({}),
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
    expect(analyserHash('#stock')).toEqual({
      ecran: 'stock',
      ligneLot: null,
      ficheOuverte: null,
      ligneEspece: null,
    });
  });
  it('adresse inconnue ou lot mal formé : retour à la réception', () => {
    expect(analyserHash('#stock/lx')).toEqual({
      ecran: 'reception',
      ligneLot: null,
      ficheOuverte: null,
      ligneEspece: null,
    });
    expect(analyserHash('')).toEqual({
      ecran: 'reception',
      ligneLot: null,
      ficheOuverte: null,
      ligneEspece: null,
    });
  });
  it('les autres écrans restent reconnus', () => {
    expect(analyserHash('#reglages').ecran).toBe('reglages');
  });
  it('#tableau ouvre le tableau de bord, sans lot ni fiche', () => {
    expect(analyserHash('#tableau')).toEqual({
      ecran: 'tableau',
      ligneLot: null,
      ficheOuverte: null,
      ligneEspece: null,
    });
  });
  it('#reception/f<id> ouvre une fiche de réception', () => {
    expect(analyserHash('#reception/fAbc12')).toEqual({
      ecran: 'reception',
      ficheOuverte: 'Abc12',
      ligneLot: null,
      ligneEspece: null,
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
      useUiStore.getState().filtrerStock({ statut: 'À trier' });
      expect(location.hash).toBe('stock');
      expect(useUiStore.getState()).toMatchObject({
        ecran: 'stock',
        ligneLot: null,
        filtre: { statut: 'À trier' },
      });
      useUiStore.getState().aller('sorties');
      expect(useUiStore.getState().filtre.statut).toBe('À trier');
      useUiStore.getState().filtrerStock({});
      expect(useUiStore.getState().filtre.statut).toBeUndefined();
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

describe('uiStore : arrivée et retouche du filtre (D-16, D-18)', () => {
  it('filtrerStock ouvre le Stock, pose le filtre et compte une arrivée', () => {
    vi.stubGlobal('location', { hash: '' });
    try {
      useUiStore.getState().aller('aide');
      const avant = useUiStore.getState().arrivee;
      useUiStore.getState().filtrerStock({ espece: 'Silva specimen', enStock: true });
      expect(location.hash).toBe('stock');
      expect(useUiStore.getState()).toMatchObject({
        ecran: 'stock',
        filtre: { espece: 'Silva specimen', enStock: true },
        arrivee: avant + 1,
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('changerFiltre ne compte pas d’arrivée et ne navigue pas ; le filtre survit ailleurs', () => {
    vi.stubGlobal('location', { hash: '' });
    try {
      useUiStore.getState().aller('aide');
      const avant = useUiStore.getState().arrivee;
      useUiStore.getState().changerFiltre({ enStock: true });
      expect(location.hash).toBe('aide');
      expect(useUiStore.getState()).toMatchObject({
        ecran: 'aide',
        filtre: { enStock: true },
        arrivee: avant,
      });
      useUiStore.getState().aller('sorties');
      expect(useUiStore.getState().filtre).toEqual({ enStock: true });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('uiStore : fiche espèce (D-13)', () => {
  it('#espece/l12 ouvre la fiche de la ligne 12, sans lot ni fiche de réception', () => {
    expect(analyserHash('#espece/l12')).toEqual({
      ecran: 'espece',
      ligneLot: null,
      ficheOuverte: null,
      ligneEspece: 12,
    });
  });
  it('sans ligne, l’adresse n’a pas de sens : réception', () => {
    expect(analyserHash('#espece').ecran).toBe('reception');
    expect(analyserHash('#espece/lx').ecran).toBe('reception');
  });
  it('ouvrirEspece écrit l’adresse ; toute autre navigation remet la ligne à null', () => {
    vi.stubGlobal('location', { hash: '' });
    try {
      const ui = useUiStore.getState();
      ui.ouvrirSortie(3, undefined, true);
      ui.ouvrirEspece(12);
      expect(location.hash).toBe('espece/l12');
      expect(useUiStore.getState()).toMatchObject({
        ecran: 'espece',
        ligneEspece: 12,
        ligneLot: null,
        ficheOuverte: null,
        typeMouvementDemande: null,
        brutDemande: false,
      });
      for (const sortir of [
        () => ui.aller('stock'),
        () => ui.ouvrirLot(3),
        () => ui.ouvrirSortie(3),
        () => ui.fermerLot(),
        () => ui.ouvrirFiche('abc'),
        () => ui.fermerFiche(),
        () => ui.filtrerStock({}),
      ]) {
        ui.ouvrirEspece(12);
        sortir();
        expect(useUiStore.getState().ligneEspece).toBeNull();
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
