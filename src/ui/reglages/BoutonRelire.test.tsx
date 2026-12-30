// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from '../../base/erreurs';
import { baseStore } from '../../store/baseStore';
import type { ResultatRelecture } from '../../store/baseStore';
import { classeurV2, etatPretV2, lotV2 } from '../../../tests/fabriques/baseDeTestV2';
import { BoutonRelire } from './BoutonRelire';

const { relire: relireInitial } = baseStore.getState();

beforeEach(() => {
  baseStore.setState({
    etat: etatPretV2(classeurV2([lotV2(2), lotV2(3)], [], [])),
    ecritureEnCours: null,
  });
});
afterEach(() => {
  cleanup();
  baseStore.setState({ etat: { statut: 'chargement' }, relire: relireInitial });
});

const bouton = () => screen.queryByRole<HTMLButtonElement>('button', { name: 'Relire la base' });
const cliquer = () =>
  act(async () => {
    fireEvent.click(bouton()!);
  });

describe('BoutonRelire', () => {
  it('sans prop : relit la base du store et dit le nombre de lots', async () => {
    const relire = vi.fn(async (): Promise<ResultatRelecture> => 'ok');
    baseStore.setState({ relire });
    render(<BoutonRelire />);
    await cliquer();
    expect(relire).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toBe('Base relue : 2 lots.');
    expect(bouton()).toBeNull();
  });

  it('avec `relire` : cette fonction seule, une fois ; bouton désactivé pendant l’attente', async () => {
    const duStore = vi.fn(async (): Promise<ResultatRelecture> => 'ok');
    baseStore.setState({ relire: duStore });
    let finir!: (r: ResultatRelecture) => void;
    const relire = vi.fn(() => new Promise<ResultatRelecture>((resoudre) => (finir = resoudre)));
    render(<BoutonRelire relire={relire} />);
    await cliquer();
    expect(screen.getByRole('status').textContent).toBe('Relecture de votre base…');
    expect(bouton()?.disabled).toBe(true);
    await cliquer();
    await act(async () => finir('ok'));
    expect(relire).toHaveBeenCalledTimes(1);
    expect(duStore).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toBe('Base relue : 2 lots.');
  });

  it.each([
    ['echec', 'alert', MESSAGES_DEPOT.injoignable],
    ['repli', 'alert', MESSAGE_BASE_EN_REPLI],
    ['perimee', 'status', 'Un enregistrement est passé pendant la relecture : relisez la base.'],
  ] as const)('%s : annoncé, le bouton reste', async (resultat, role, message) => {
    render(<BoutonRelire relire={async () => resultat} />);
    await cliquer();
    expect(screen.getByRole(role).textContent).toBe(message);
    expect(bouton()?.disabled).toBe(false);
  });
});
