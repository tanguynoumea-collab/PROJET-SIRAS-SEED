// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { classeurV2, etatPretV2, lotV2, mouvementV2 } from '../../../tests/fabriques/baseDeTestV2';
import { MESSAGE_FORMAT_ANCIEN } from '../../domaine/xlsx/erreurs';
import { EcranStock } from './EcranStock';

afterEach(() => {
  cleanup();
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, db: null });
  useUiStore.getState().aller('stock');
  useUiStore.getState().filtrerStock(null);
});

// Trois lots : Disponible (ligne 2), À trier (3), Éliminé (4).
function troisLots() {
  const l2 = lotV2(2, { espece: 'Espece Alpha', site: 'Site A', masseTrieeG: 1470 });
  const l3 = lotV2(3, { espece: 'Espece Beta', site: 'Site B', masseTrieeG: null });
  const l4 = lotV2(4, { espece: 'Espece Gamma', site: 'Site C', cloture: 'Éliminé' });
  const m = mouvementV2(2, { identifiant: l2.identifiant, masseG: 342 });
  return etatPretV2(classeurV2([l2, l3, l4], [m]));
}

describe('EcranStock (format 2)', () => {
  it('trois lots : numéro, espèce, site, restant et pastille', () => {
    baseStore.setState({ etat: troisLots() });
    render(<EcranStock />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    const ligneDe = (espece: string) => screen.getByText(espece).closest('li') as HTMLElement;
    const alpha = ligneDe('Espece Alpha');
    expect(within(alpha).getByText('Site A')).toBeTruthy();
    expect(alpha.textContent?.replace(/\s/g, '')).toContain('1128g');
    expect(within(alpha).getByText('Disponible')).toBeTruthy();
    const beta = ligneDe('Espece Beta');
    expect(beta.textContent).toContain('—');
    expect(within(beta).getByText('À trier')).toBeTruthy();
    expect(within(ligneDe('Espece Gamma')).getByText('Éliminé')).toBeTruthy();
  });

  it('filtre « À trier » : une ligne et compteur « 1 lot sur 3 »', () => {
    baseStore.setState({ etat: troisLots() });
    render(<EcranStock />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Filtrer par statut' }), {
      target: { value: 'À trier' },
    });
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toContain('1 lot sur 3');
  });

  it('filtre sans résultat : « Aucun lot Masse inconnue » et « Effacer le filtre »', () => {
    baseStore.setState({ etat: troisLots() });
    render(<EcranStock />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Filtrer par statut' }), {
      target: { value: 'Masse inconnue' },
    });
    expect(screen.getByText('Aucun lot Masse inconnue')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Effacer le filtre' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('filtre déjà posé par le store : la liste arrive filtrée', () => {
    baseStore.setState({ etat: troisLots() });
    useUiStore.getState().filtrerStock('Éliminé');
    render(<EcranStock />);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('recherche texte : un lot, au singulier', async () => {
    baseStore.setState({ etat: troisLots() });
    render(<EcranStock />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'beta' } });
    expect(await screen.findByText('1 lot')).toBeTruthy();
  });

  it('250 lots : 100 lignes puis 200', () => {
    const lots = Array.from({ length: 250 }, (_, i) => lotV2(i + 2));
    baseStore.setState({ etat: etatPretV2(classeurV2(lots)) });
    render(<EcranStock />);
    expect(screen.getAllByRole('listitem')).toHaveLength(100);
    fireEvent.click(screen.getByRole('button', { name: 'Afficher 100 de plus' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(200);
  });

  it('clic sur un lot : ouvre la fiche', () => {
    baseStore.setState({ etat: troisLots() });
    render(<EcranStock />);
    fireEvent.click(screen.getAllByRole('button', { name: /Espece Alpha/ })[0]!);
    expect(useUiStore.getState().ligneLot).toBe(2);
  });

  it('base au format 1 : message D-09 seul, sans Réessayer', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'format_ancien', message: MESSAGE_FORMAT_ANCIEN },
    });
    render(<EcranStock />);
    expect(screen.getByRole('alert').textContent).toBe(MESSAGE_FORMAT_ANCIEN);
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
  });

  it('base non prête : squelette occupé', () => {
    const { container } = render(<EcranStock />);
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
  });
});

describe('EcranStock : erreur de base (04.5 C6)', () => {
  const reessayerOrigine = baseStore.getState().reessayer;
  afterEach(() => {
    baseStore.setState({ reessayer: reessayerOrigine });
  });

  it('erreur : message de la base et « Réessayer »', () => {
    const reessayer = vi.fn(async () => undefined);
    baseStore.setState({
      etat: { statut: 'erreur', code: 'injoignable', message: 'M' },
      reessayer,
    });
    const { container } = render(<EcranStock />);
    expect(screen.getByRole('alert').textContent).toContain('M');
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(reessayer).toHaveBeenCalledTimes(1);
  });
});
