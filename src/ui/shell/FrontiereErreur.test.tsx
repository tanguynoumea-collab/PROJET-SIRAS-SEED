// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FrontiereErreur, MESSAGE_FRONTIERE } from './FrontiereErreur';

let leve = true;
function Bombe() {
  if (leve) throw new Error('boum');
  return <p>Écran rétabli</p>;
}

beforeEach(() => {
  leve = true;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  location.hash = '';
});

describe('FrontiereErreur', () => {
  it('affiche le message et les deux boutons quand un enfant lève', () => {
    render(
      <FrontiereErreur>
        <Bombe />
      </FrontiereErreur>,
    );
    expect(screen.getByRole('alert').textContent).toContain(MESSAGE_FRONTIERE);
    expect(screen.getByRole('button', { name: 'Recharger' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ouvrir le diagnostic' })).toBeTruthy();
  });

  it('Ouvrir le diagnostic pose le hash et réinitialise la frontière', () => {
    render(
      <FrontiereErreur>
        <Bombe />
      </FrontiereErreur>,
    );
    leve = false;
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le diagnostic' }));
    expect(location.hash).toBe('#diagnostic');
    expect(screen.getByText('Écran rétabli')).toBeTruthy();
  });

  it('Recharger appelle la fonction de rechargement', () => {
    const recharger = vi.fn();
    render(
      <FrontiereErreur recharger={recharger}>
        <Bombe />
      </FrontiereErreur>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Recharger' }));
    expect(recharger).toHaveBeenCalledOnce();
  });

  it('avec un repli : il remplace le message d’écran', () => {
    render(
      <FrontiereErreur repli={<p>Carte en échec</p>}>
        <Bombe />
      </FrontiereErreur>,
    );
    expect(screen.getByText('Carte en échec')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Recharger' })).toBeNull();
  });
});

describe('FrontiereErreur : reprise (D-23)', () => {
  const a = {};
  const b = {};
  const vue = (reprise: unknown) => (
    <FrontiereErreur reprise={reprise} repli={<p>Carte en échec</p>}>
      <Bombe />
    </FrontiereErreur>
  );

  it('une nouvelle reprise rend de nouveau les enfants', () => {
    const { rerender } = render(vue(a));
    leve = false;
    rerender(vue(b));
    expect(screen.getByText('Écran rétabli')).toBeTruthy();
    expect(screen.queryByText('Carte en échec')).toBeNull();
  });

  it('la même reprise laisse le repli', () => {
    const { rerender } = render(vue(a));
    leve = false;
    rerender(vue(a));
    expect(screen.getByText('Carte en échec')).toBeTruthy();
  });

  it('nouvel échec après reprise : le repli reste, sans boucle', () => {
    const { rerender } = render(vue(a));
    rerender(vue(b));
    expect(screen.getByText('Carte en échec')).toBeTruthy();
    expect(vi.mocked(console.error).mock.calls.length).toBeLessThan(20);
  });
});
