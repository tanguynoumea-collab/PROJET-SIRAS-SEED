// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import {
  classeurV2,
  etatPretV2,
  listesV2,
  lotV2,
  mouvementV2,
  testV2,
} from '../../../tests/fabriques/baseDeTestV2';
import { attributsV2 } from '../../../tests/fabriques/classeurV2';
import { serieDuJourLocal } from '../../domaine/dates/serie';
import { MESSAGE_FORMAT_ANCIEN } from '../../domaine/xlsx/erreurs';
import type { FiltreStock } from '../../domaine/stock/filtreStock';
import { EcranStock } from './EcranStock';
import { libellesFiltre } from './PucesFiltre';

afterEach(() => {
  cleanup();
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, db: null });
  useUiStore.getState().aller('stock');
  useUiStore.getState().filtrerStock({});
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
    useUiStore.getState().filtrerStock({ statut: 'Éliminé' });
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
    fireEvent.click(screen.getByRole('button', { name: 'Afficher plus' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(200);
  });

  it('grammes de la liste : milliers séparés et trois décimales', () => {
    baseStore.setState({ etat: etatPretV2(classeurV2([lotV2(2, { masseTrieeG: 1470.125 })])) });
    render(<EcranStock />);
    const restant = document.querySelector('.lot-restant')!.textContent!;
    expect(restant.replace(/\s/g, ' ')).toBe('1 470,125 g');
  });

  it('recherche sans résultat : la raison, puis « Effacer les filtres » remet tout à zéro', async () => {
    baseStore.setState({ etat: troisLots() });
    render(<EcranStock />);
    const champ = screen.getByRole<HTMLInputElement>('searchbox');
    fireEvent.change(screen.getByRole('combobox', { name: 'Filtrer par statut' }), {
      target: { value: 'À trier' },
    });
    fireEvent.change(champ, { target: { value: 'zzz' } });
    expect(await screen.findByText('Aucun lot pour "zzz"')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Effacer les filtres' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Effacer les filtres' }));
    expect(champ.value).toBe('');
    expect(useUiStore.getState().filtre).toEqual({});
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(document.activeElement).toBe(champ);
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

describe('EcranStock : filtre à plusieurs conditions (D-16, D-18, D-19)', () => {
  const silva = (ligne: number, extra: Parameters<typeof lotV2>[1] = {}) =>
    lotV2(ligne, { espece: 'Silva specimen', ...extra });

  // Cinq lots : deux Silva en stock (2, 3), un Silva éliminé (4), deux d'une autre espèce (5, 6).
  function cinqLots() {
    return etatPretV2(
      classeurV2([silva(2), silva(3), silva(4, { cloture: 'Éliminé' }), lotV2(5), lotV2(6)]),
    );
  }

  const arriver = (filtre: Parameters<ReturnType<typeof useUiStore.getState>['filtrerStock']>[0]) =>
    act(() => useUiStore.getState().filtrerStock(filtre));
  const bouton = (name: string) => screen.queryByRole('button', { name });
  const champ = () => screen.getByRole('searchbox') as HTMLInputElement;
  const choix = () =>
    screen.getByRole('combobox', { name: 'Filtrer par statut' }) as HTMLSelectElement;
  const compte = () => screen.getByRole('status').textContent?.replace(/\s/g, ' ');

  it('espèce et « Encore en stock » : deux puces, « Effacer les filtres », « 2 lots sur 5 »', () => {
    baseStore.setState({ etat: cinqLots() });
    arriver({ espece: 'Silva specimen', enStock: true });
    render(<EcranStock />);
    expect(bouton('Retirer le filtre Espèce : Silva specimen')?.textContent).toBe(
      'Espèce : Silva specimen',
    );
    expect(bouton('Retirer le filtre Encore en stock')).toBeTruthy();
    expect(bouton('Effacer les filtres')).toBeTruthy();
    expect(compte()).toBe('2 lots sur 5');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('retirer la puce de l’espèce garde l’autre, le focus va au choix de statut', () => {
    baseStore.setState({ etat: cinqLots() });
    arriver({ espece: 'Silva specimen', enStock: true });
    render(<EcranStock />);
    fireEvent.click(bouton('Retirer le filtre Espèce : Silva specimen')!);
    expect(useUiStore.getState().filtre).toEqual({ enStock: true });
    expect(bouton('Retirer le filtre Encore en stock')).toBeTruthy();
    expect(bouton('Effacer les filtres')).toBeNull();
    expect(compte()).toBe('4 lots sur 5');
    expect(document.activeElement).toBe(choix());
  });

  it('retirer la puce de l’espèce garde le statut', () => {
    baseStore.setState({ etat: cinqLots() });
    arriver({ statut: 'Disponible', espece: 'Silva specimen' });
    render(<EcranStock />);
    expect(compte()).toBe('2 lots sur 5');
    fireEvent.click(bouton('Retirer le filtre Espèce : Silva specimen')!);
    expect(useUiStore.getState().filtre).toStrictEqual({ statut: 'Disponible' });
    expect(choix().value).toBe('Disponible');
    expect(compte()).toBe('4 lots sur 5');
  });

  it('choisir un statut garde l’espèce et « Encore en stock »', () => {
    baseStore.setState({ etat: cinqLots() });
    arriver({ espece: 'Silva specimen', enStock: true });
    render(<EcranStock />);
    fireEvent.change(choix(), { target: { value: 'Disponible' } });
    expect(useUiStore.getState().filtre).toStrictEqual({
      espece: 'Silva specimen',
      enStock: true,
      statut: 'Disponible',
    });
    expect(bouton('Retirer le filtre Espèce : Silva specimen')).toBeTruthy();
    expect(bouton('Retirer le filtre Encore en stock')).toBeTruthy();
    expect(compte()).toBe('2 lots sur 5');
  });

  it('test ancien : 12 mois pile reste récent, un jour de plus entre dans la liste', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 11, 4, 9));
      const lots = [silva(2, { site: 'Site 02' }), silva(3, { site: 'Site 03' })];
      const germination = (ligne: number, lot: number, date: Date) =>
        testV2(ligne, {
          identifiant: lots[lot]!.identifiant,
          date: serieDuJourLocal(date),
          type: 'germination',
          grainesParGramme: null,
          tauxGermination: 0.5,
        });
      const tests = [
        germination(2, 0, new Date(2025, 11, 4)),
        germination(3, 1, new Date(2025, 11, 3)),
      ];
      baseStore.setState({ etat: etatPretV2(classeurV2(lots, [], tests)) });
      arriver({ critere: { type: 'test_ancien' } });
      render(<EcranStock />);
      expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
        expect.stringContaining('Site 03'),
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('statut et critère : le choix affiche Disponible, une puce « Jamais testés »', () => {
    baseStore.setState({ etat: troisLots() });
    arriver({ statut: 'Disponible', critere: { type: 'jamais_teste' } });
    render(<EcranStock />);
    expect(choix().value).toBe('Disponible');
    expect(bouton('Retirer le filtre Jamais testés')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(bouton('Effacer les filtres')!);
    expect(useUiStore.getState().filtre).toEqual({});
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(document.activeElement).toBe(choix());
  });

  it('« Statut : tous » retire la seule condition de statut', () => {
    baseStore.setState({ etat: cinqLots() });
    arriver({ statut: 'Éliminé', enStock: true });
    render(<EcranStock />);
    fireEvent.change(choix(), { target: { value: '' } });
    expect(useUiStore.getState().filtre).toStrictEqual({ enStock: true });
  });

  it('durée dépassée : du plus dépassé au moins dépassé, même après une recherche', async () => {
    const listes = listesV2({ especes: [{ code: 'SIL', espece: 'Silva specimen' }] });
    const lots = [
      silva(2, { dateReception: 45000, site: 'Site 02' }),
      silva(3, { dateReception: 44000, site: 'Site 03' }),
      silva(4, { dateReception: 44500, site: 'Site 04' }),
    ];
    const attributs = [
      attributsV2(2, 'Silva specimen', {
        dureeConservation: { etat: 'renseigne', valeur: 1 },
      }),
    ];
    baseStore.setState({ etat: etatPretV2(classeurV2(lots, [], [], listes, attributs)) });
    arriver({ critere: { type: 'duree_depassee' } });
    render(<EcranStock />);
    const numeros = () =>
      screen.getAllByRole('listitem').map((li) => /Site (0[0-9])/.exec(li.textContent ?? '')?.[1]);
    expect(numeros()).toEqual(['03', '04', '02']);
    fireEvent.change(champ(), { target: { value: 'silva' } });
    expect(await screen.findByText('3 lots sur 3')).toBeTruthy();
    expect(numeros()).toEqual(['03', '04', '02']);
  });

  it('une arrivée efface la recherche et la pagination ; une puce retirée les garde', () => {
    const lots = Array.from({ length: 250 }, (_, i) => lotV2(i + 2));
    baseStore.setState({ etat: etatPretV2(classeurV2(lots)) });
    render(<EcranStock />);
    fireEvent.click(screen.getByRole('button', { name: 'Afficher plus' }));
    fireEvent.change(champ(), { target: { value: 'site' } });
    arriver({ enStock: true, espece: 'Exemplum montanum' });
    expect(champ().value).toBe('');
    expect(screen.getAllByRole('listitem')).toHaveLength(100);
    fireEvent.change(champ(), { target: { value: 'site' } });
    fireEvent.click(bouton('Retirer le filtre Encore en stock')!);
    expect(champ().value).toBe('site');
  });

  it('2801 lots : le compte écrit « sur 2 801 »', () => {
    const lots = Array.from({ length: 2801 }, (_, i) => lotV2(i + 2));
    baseStore.setState({ etat: etatPretV2(classeurV2(lots)) });
    arriver({ enStock: true });
    render(<EcranStock />);
    expect(compte()).toBe('2 801 lots sur 2 801');
  });

  it('deux conditions sans résultat : un message et un seul « Effacer les filtres »', () => {
    baseStore.setState({ etat: cinqLots() });
    arriver({ espece: 'Silva specimen', statut: 'Masse inconnue' });
    render(<EcranStock />);
    expect(screen.getByText('Aucun lot ne correspond à ces filtres')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Effacer les filtres' })).toHaveLength(1);
    fireEvent.click(bouton('Effacer les filtres')!);
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
  });

  it('libellés des critères', () => {
    const libelle = (f: FiltreStock) => libellesFiltre(f).map((x) => x.texte);
    expect(libelle({})).toEqual([]);
    expect(libelle({ statut: 'Disponible' })).toEqual([]);
    expect(
      (
        [
          { type: 'jamais_compte' },
          { type: 'jamais_teste' },
          { type: 'test_ancien' },
          { type: 'test_sans_date' },
          { type: 'duree_depassee' },
          { type: 'annee', annee: 2023 },
          { type: 'annee', annee: null },
          { type: 'hors_liste' },
        ] as const
      ).flatMap((critere) => libelle({ critere })),
    ).toEqual([
      'Jamais comptés',
      'Jamais testés',
      'Testés il y a plus de 12 mois',
      'Test sans date',
      'Durée de conservation dépassée',
      'Reçus en 2023',
      'Sans date de réception',
      'Espèce hors liste',
    ]);
  });
});
