// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useUiStore } from '../../store/uiStore';
import { MenuAutresActions } from './MenuAutresActions';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useUiStore.getState().aller('stock');
});

describe('MenuAutresActions', () => {
  it('rien sans action', () => {
    const { container } = render(<MenuAutresActions ligne={2} actions={[]} />);
    expect(container.textContent).toBe('');
  });

  it('ouvre un menu à une seule entrée ; clic : ajustement puis fermeture', () => {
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
});
