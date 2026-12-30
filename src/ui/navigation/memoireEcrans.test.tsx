// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoireEcrans, useEtatGarde } from './memoireEcrans';

afterEach(cleanup);

function Compteur({ cle = 'essai.compte', initial = 0 }) {
  const [n, poser] = useEtatGarde(cle, initial);
  return (
    <button type="button" onClick={() => poser(n + 1)}>
      {n}
    </button>
  );
}

const valeur = () => screen.getByRole('button').textContent;
const cliquer = () => fireEvent.click(screen.getByRole('button'));

/** L'écran se démonte quand `montre` est faux ; la mémoire, elle, reste. */
const sous = (montre: boolean, cle?: string) => (
  <MemoireEcrans>{montre ? <Compteur cle={cle} /> : null}</MemoireEcrans>
);

describe('useEtatGarde', () => {
  it('la valeur posée revient après démontage et remontage sous la même mémoire', () => {
    const { rerender } = render(sous(true));
    cliquer();
    cliquer();
    rerender(sous(false));
    expect(screen.queryByRole('button')).toBeNull();
    rerender(sous(true));
    expect(valeur()).toBe('2');
  });

  it('une autre clé repart de l’initiale', () => {
    const { rerender } = render(sous(true));
    cliquer();
    rerender(sous(false));
    rerender(sous(true, 'essai.autre'));
    expect(valeur()).toBe('0');
  });

  it('une autre mémoire repart de l’initiale', () => {
    const premiere = render(sous(true));
    cliquer();
    premiere.unmount();
    render(sous(true));
    expect(valeur()).toBe('0');
  });

  it('sans fournisseur, c’est un état ordinaire, perdu au démontage', () => {
    const premier = render(<Compteur initial={5} />);
    cliquer();
    expect(valeur()).toBe('6');
    premier.unmount();
    render(<Compteur initial={5} />);
    expect(valeur()).toBe('5');
  });
});
