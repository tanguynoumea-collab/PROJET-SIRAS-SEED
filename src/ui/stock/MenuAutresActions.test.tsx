// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
});
