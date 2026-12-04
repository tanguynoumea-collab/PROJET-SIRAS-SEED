// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import type { EtatBase } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { indexerLots } from '../../domaine/recherche/indexer';
import type { Classeur, Lot } from '../../domaine/modele/types';
import { EcranStock } from './EcranStock';

afterEach(() => {
  cleanup();
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, db: null });
  useUiStore.getState().aller('stock');
});

export function lot(ligne: number, extra: Partial<Lot> = {}): Lot {
  return {
    ligne,
    numeroLot: String(250000 + ligne),
    espece: 'Agathis ovata',
    dateReception: 43800 + ligne,
    lieuCollecte: 'Voh',
    client: null,
    collecteur: null,
    masseBruteG: 100,
    masseTrieeG: 50,
    dateComptage: null,
    grainesParGramme: null,
    dateGermination: null,
    tauxGermination: null,
    remarques: null,
    ...extra,
  };
}

export function classeurDe(lots: Lot[]): Classeur {
  return {
    lots,
    sorties: [],
    listes: { especes: [], sites: [], clients: [] },
  } as unknown as Classeur;
}

export function pret(lots: Lot[]): EtatBase {
  const classeur = classeurDe(lots);
  return {
    statut: 'pret',
    base: { repli: false, classeur },
    index: indexerLots(classeur),
    anomalies: new Map(),
    bienvenue: false,
  } as unknown as EtatBase;
}

describe('EcranStock', () => {
  it('250 lots : 100 lignes puis 200, la requête remet à 100', () => {
    const lots = Array.from({ length: 250 }, (_, i) => lot(i + 2));
    baseStore.setState({ etat: pret(lots) });
    render(<EcranStock />);
    expect(screen.getAllByRole('listitem')).toHaveLength(100);
    expect(screen.getByRole('status').textContent).toContain('250 lots');
    fireEvent.click(screen.getByRole('button', { name: 'Afficher 100 de plus' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(200);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher un lot' }), {
      target: { value: 'agathis' },
    });
    expect(screen.getAllByRole('listitem')).toHaveLength(100);
  });

  it('« agathis 2019 » ne garde que les lots attendus, au singulier pour un lot', async () => {
    const lots = [
      lot(2, { numeroLot: '190101', dateReception: 43600 }),
      lot(3, { numeroLot: '210101', dateReception: 44300, espece: 'Agathis ovata' }),
      lot(4, { numeroLot: '190102', dateReception: 43600, espece: 'Acacia spirorbis' }),
    ];
    baseStore.setState({ etat: pret(lots) });
    render(<EcranStock />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'agathis 2019' } });
    expect(await screen.findByText('1 lot')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('aucun résultat : message et effacement des filtres', async () => {
    baseStore.setState({ etat: pret([lot(2)]) });
    render(<EcranStock />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz inconnu' } });
    expect(await screen.findByText('Aucun lot pour "zzz inconnu"')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Effacer les filtres' }));
    expect(await screen.findAllByRole('listitem')).toHaveLength(1);
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('');
  });

  it('stock inconnu : libellé doux, jamais en erreur ; clic ouvre la fiche', () => {
    baseStore.setState({ etat: pret([lot(2, { masseTrieeG: 0 })]) });
    render(<EcranStock />);
    const el = screen.getByText('Stock inconnu');
    expect(el.className).toContain('lot-stock-doux');
    fireEvent.click(screen.getAllByRole('button')[0]!);
    expect(useUiStore.getState().ligneLot).toBe(2);
    expect(location.hash).toBe('#stock/l2');
  });

  it('base non prête : squelette occupé', () => {
    const { container } = render(<EcranStock />);
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
  });
});
