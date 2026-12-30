// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { gesteStore } from '../../store/gesteStore';
import { useUiStore } from '../../store/uiStore';
import { MenuAutresActions } from './MenuAutresActions';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useUiStore.getState().aller('stock');
  gesteStore.setState({ geste: null });
});

describe('MenuAutresActions', () => {
  it('rien sans action', () => {
    const { container } = render(<MenuAutresActions ligne={2} actions={[]} />);
    expect(container.textContent).toBe('');
  });

  // Changement de règle D-10 (14/12/2026) : le menu ne se limite plus à « Corriger la masse ».
  it('ouvre le menu ; clic : ajustement puis fermeture', () => {
    const ouvrir = vi.fn();
    useUiStore.setState({ ouvrirSortie: ouvrir });
    render(<MenuAutresActions ligne={7} actions={['corriger_masse']} />);
    const bouton = screen.getByRole('button', { name: 'Autres actions' });
    expect(bouton.getAttribute('aria-haspopup')).toBe('menu');
    expect(bouton.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(bouton);
    expect(bouton.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Corriger la masse (ajustement)' }));
    expect(ouvrir).toHaveBeenCalledWith(7, "ajustement d'inventaire");
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('Flèche bas : focus sur l’entrée ; Échap ferme et rend le focus', async () => {
    render(<MenuAutresActions ligne={2} actions={['corriger_masse']} />);
    const bouton = screen.getByRole('button', { name: 'Autres actions' });
    bouton.focus();
    fireEvent.keyDown(bouton, { key: 'ArrowDown' });
    const entree = await screen.findByRole('menuitem');
    await vi.waitFor(() => expect(document.activeElement).toBe(entree));
    fireEvent.keyDown(entree, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(bouton);
  });

  it('clic hors du menu : ferme', () => {
    render(<MenuAutresActions ligne={2} actions={['corriger_masse']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Autres actions' }));
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('menu complet dans l’ordre reçu et chaque geste ouvre sa cible', () => {
    const ouvrirSortie = vi.fn();
    useUiStore.setState({ ouvrirSortie });
    const onChoix = vi.fn();
    render(
      <MenuAutresActions
        ligne={5}
        onChoix={onChoix}
        actions={['saisir_test', 'sortie_brut', 'corriger_masse', 'cloturer', 'annuler_cloture']}
      />,
    );
    const ouvrirMenu = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Autres actions' }));
    ouvrirMenu();
    expect(screen.getAllByRole('menuitem').map((e) => e.textContent)).toEqual([
      'Saisir un test',
      'Sortie de brut…',
      'Corriger la masse (ajustement)',
      'Clôturer le lot…',
      'Annuler la clôture…',
    ]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Saisir un test' }));
    expect(gesteStore.getState().geste).toEqual({ type: 'test', ligne: 5 });
    ouvrirMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Clôturer le lot…' }));
    expect(gesteStore.getState().geste).toEqual({ type: 'cloture', ligne: 5 });
    ouvrirMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Annuler la clôture…' }));
    expect(gesteStore.getState().geste).toEqual({ type: 'annulation_cloture', ligne: 5 });
    ouvrirMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sortie de brut…' }));
    expect(ouvrirSortie).toHaveBeenCalledWith(5, undefined, true);
    expect(onChoix).toHaveBeenCalledTimes(4);
    expect(onChoix).toHaveBeenLastCalledWith('sortie_brut');
  });

  it('sorties désactivées : elles n’ouvrent rien ; les gestes marchent (10.1.1 D-04)', () => {
    const ouvrirSortie = vi.fn();
    useUiStore.setState({ ouvrirSortie });
    render(
      <MenuAutresActions
        ligne={5}
        raisonSortie="Une sortie attend."
        actions={['saisir_test', 'sortie_brut', 'corriger_masse']}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Autres actions' }));
    for (const name of ['Sortie de brut…', 'Corriger la masse (ajustement)']) {
      const entree = screen.getByRole('menuitem', { name });
      expect(entree.getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(entree);
    }
    expect(ouvrirSortie).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Saisir un test' }));
    expect(gesteStore.getState().geste).toEqual({ type: 'test', ligne: 5 });
  });

  it('gestes désactivés : ils n’ouvrent rien, le menu reste ouvert ; les sorties marchent', () => {
    const ouvrirSortie = vi.fn();
    useUiStore.setState({ ouvrirSortie });
    const onChoix = vi.fn();
    render(
      <MenuAutresActions
        ligne={5}
        onChoix={onChoix}
        raisonGestes="Une écriture est en cours."
        actions={['saisir_test', 'sortie_brut', 'corriger_masse', 'cloturer', 'annuler_cloture']}
      />,
    );
    const ouvrirMenu = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Autres actions' }));
    ouvrirMenu();
    for (const name of ['Saisir un test', 'Clôturer le lot…', 'Annuler la clôture…']) {
      const entree = screen.getByRole<HTMLButtonElement>('menuitem', { name });
      expect(entree.getAttribute('aria-disabled')).toBe('true');
      // Pas `disabled` : le focus itinérant s'y perdrait.
      expect(entree.disabled).toBe(false);
      fireEvent.click(entree);
      expect(screen.getByRole('menu')).toBeTruthy();
    }
    expect(gesteStore.getState().geste).toBeNull();
    expect(onChoix).not.toHaveBeenCalled();
    for (const name of ['Sortie de brut…', 'Corriger la masse (ajustement)']) {
      const entree = screen.getByRole('menuitem', { name });
      expect(entree.hasAttribute('aria-disabled')).toBe(false);
      fireEvent.click(entree);
      ouvrirMenu();
    }
    expect(ouvrirSortie).toHaveBeenCalledTimes(2);
  });

  // DR2-B3 : navigation au clavier du motif ARIA menu.
  describe('navigation au clavier', () => {
    const TOUTES = [
      'saisir_test',
      'sortie_brut',
      'corriger_masse',
      'cloturer',
      'annuler_cloture',
    ] as const;
    const ouvrirAuClavier = async (raisonGestes: string | null = null) => {
      render(<MenuAutresActions ligne={2} actions={TOUTES} raisonGestes={raisonGestes} />);
      const bouton = screen.getByRole('button', { name: 'Autres actions' });
      bouton.focus();
      fireEvent.keyDown(bouton, { key: 'ArrowDown' });
      const entrees = (await screen.findAllByRole('menuitem')) as [
        HTMLElement,
        HTMLElement,
        HTMLElement,
        HTMLElement,
        HTMLElement,
      ];
      await waitFor(() => expect(document.activeElement).toBe(entrees[0]));
      return { bouton, entrees };
    };

    it('les entrées ont tabIndex -1', async () => {
      const { entrees } = await ouvrirAuClavier();
      for (const e of entrees) expect(e.tabIndex).toBe(-1);
    });

    it('flèche bas avance et reboucle sur la première', async () => {
      const { entrees } = await ouvrirAuClavier();
      fireEvent.keyDown(entrees[0], { key: 'ArrowDown' });
      expect(document.activeElement).toBe(entrees[1]);
      entrees[4].focus();
      fireEvent.keyDown(entrees[4], { key: 'ArrowDown' });
      expect(document.activeElement).toBe(entrees[0]);
    });

    it('flèche haut, Début et Fin', async () => {
      const { entrees } = await ouvrirAuClavier();
      fireEvent.keyDown(entrees[0], { key: 'ArrowUp' });
      expect(document.activeElement).toBe(entrees[4]);
      fireEvent.keyDown(entrees[4], { key: 'Home' });
      expect(document.activeElement).toBe(entrees[0]);
      fireEvent.keyDown(entrees[0], { key: 'End' });
      expect(document.activeElement).toBe(entrees[4]);
    });

    it('flèche haut sur le bouton fermé : ouvre sur la dernière entrée', async () => {
      render(<MenuAutresActions ligne={2} actions={TOUTES} />);
      const bouton = screen.getByRole('button', { name: 'Autres actions' });
      bouton.focus();
      fireEvent.keyDown(bouton, { key: 'ArrowUp' });
      const entrees = await screen.findAllByRole('menuitem');
      await waitFor(() => expect(document.activeElement).toBe(entrees[4]));
    });

    it('gestes désactivés : les flèches les atteignent, Entrée n’ouvre rien', async () => {
      const { entrees } = await ouvrirAuClavier('Une écriture est en cours.');
      const cloturer = entrees[3];
      entrees[2].focus();
      fireEvent.keyDown(entrees[2], { key: 'ArrowDown' });
      expect(document.activeElement).toBe(cloturer);
      // Entrée sur un bouton : le navigateur ajoute un clic si la touche n'est pas arrêtée.
      if (fireEvent.keyDown(cloturer, { key: 'Enter' })) fireEvent.click(cloturer, { detail: 0 });
      expect(gesteStore.getState().geste).toBeNull();
      expect(screen.getByRole('menu')).toBeTruthy();
      expect(document.activeElement).toBe(cloturer);
    });

    it('Tab referme le menu sans empêcher le défaut', async () => {
      const { entrees } = await ouvrirAuClavier();
      expect(fireEvent.keyDown(entrees[0], { key: 'Tab' })).toBe(true);
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    });
  });
});
