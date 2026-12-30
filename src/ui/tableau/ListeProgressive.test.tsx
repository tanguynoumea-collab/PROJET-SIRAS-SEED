// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListeProgressive } from './ListeProgressive';

afterEach(cleanup);

const afficher = (n: number) =>
  render(
    <ListeProgressive
      elements={Array.from({ length: n }, (_, i) => i)}
      cle={(i) => i}
      rendu={(i) => `Élément ${i}`}
    />,
  );

describe('ListeProgressive', () => {
  it('montre dix lignes, puis les suivantes, et retire le bouton à la fin', () => {
    afficher(12);
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Afficher plus' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(12);
    expect(screen.queryByRole('button', { name: 'Afficher plus' })).toBeNull();
  });

  it('dix éléments : pas de bouton', () => {
    afficher(10);
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('limite fournie : elle commande la liste, et le bouton demande la suite', () => {
    const onLimite = vi.fn();
    render(
      <ListeProgressive
        elements={Array.from({ length: 30 }, (_, i) => i)}
        cle={(i) => i}
        rendu={(i) => `Élément ${i}`}
        limite={20}
        onLimite={onLimite}
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(20);
    fireEvent.click(screen.getByRole('button', { name: 'Afficher plus' }));
    expect(onLimite).toHaveBeenCalledWith(30);
    expect(screen.getAllByRole('listitem')).toHaveLength(20);
  });
});
