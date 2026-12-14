// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { classeurV2, etatPretV2, lotV2 } from '../../../tests/fabriques/baseDeTestV2';
import { EtatBase } from './EtatBase';

afterEach(() => {
  cleanup();
  baseStore.setState({
    etat: { statut: 'chargement' },
    depot: null,
    db: null,
    ecritureEnCours: null,
    baseARelire: false,
  });
  useUiStore.getState().filtrerStock(null);
});

// Lot sans masse triée : « À trier » ; sans aucune masse : « Masse inconnue ».
const aTrier = (l: number) => lotV2(l, { masseTrieeG: null, masseBruteG: 800 });
const inconnu = (l: number) => lotV2(l, { masseTrieeG: null, masseBruteG: null });

describe('EtatBase : première ouverture en format 2 (D-16)', () => {
  it('affiche le nombre de lots et les deux liens vers le Stock filtré', () => {
    const c = classeurV2([aTrier(2), inconnu(3), inconnu(4)]);
    baseStore.setState({ etat: etatPretV2(c, { bandeauFormat2: true }) });
    render(<EtatBase />);
    expect(screen.getByText('Votre base est au format 2 : 3 lots')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '1 lot à trier' }));
    expect(useUiStore.getState().filtreStatut).toBe('À trier');
    fireEvent.click(screen.getByRole('button', { name: '2 lots à masse inconnue' }));
    expect(useUiStore.getState().filtreStatut).toBe('Masse inconnue');
    // Les liens ne masquent pas le bandeau.
    expect(screen.getByText(/Votre base est au format 2/)).toBeTruthy();
  });

  it('Compris masque le bandeau', () => {
    const masquer = vi.fn(async () => undefined);
    baseStore.setState({
      etat: etatPretV2(classeurV2([aTrier(2)]), { bandeauFormat2: true }),
      masquerBandeauFormat2: masquer,
    });
    render(<EtatBase />);
    fireEvent.click(screen.getByRole('button', { name: 'Compris' }));
    expect(masquer).toHaveBeenCalled();
  });

  it('aucun lot à trier : pas de lien « à trier » ; bandeau déjà vu : absent', () => {
    baseStore.setState({ etat: etatPretV2(classeurV2([lotV2(2)]), { bandeauFormat2: true }) });
    render(<EtatBase />);
    expect(screen.queryByRole('button', { name: /à trier/ })).toBeNull();
    cleanup();
    baseStore.setState({ etat: etatPretV2(classeurV2([lotV2(2)]), { bandeauFormat2: false }) });
    render(<EtatBase />);
    expect(screen.queryByText(/au format 2/)).toBeNull();
  });
});

describe('EtatBase : bandeau « pas encore relue » (07.1 D-05)', () => {
  it('Relire la base grisé pendant une écriture, actif sinon', () => {
    baseStore.setState({
      etat: etatPretV2(classeurV2([aTrier(2)]), { bandeauFormat2: false }),
      baseARelire: true,
      ecritureEnCours: 'geste',
    });
    render(<EtatBase />);
    const bouton = () =>
      screen.getByRole('button', { name: 'Relire la base' }) as HTMLButtonElement;
    expect(bouton().disabled).toBe(true);
    cleanup();
    baseStore.setState({ ecritureEnCours: null });
    render(<EtatBase />);
    expect(bouton().disabled).toBe(false);
  });
});

describe('EtatBase : base encore au format 1 (D-09)', () => {
  it('message seul, sans Réessayer, Relire la base ni Réparer', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'format_ancien', message: 'Votre base est au format 1.' },
      depot: {} as never,
    });
    render(<EtatBase />);
    expect(screen.getByText('Votre base est au format 1.')).toBeTruthy();
    for (const nom of ['Réessayer', 'Relire la base', 'Réparer']) {
      expect(screen.queryByRole('button', { name: nom })).toBeNull();
    }
  });
});
