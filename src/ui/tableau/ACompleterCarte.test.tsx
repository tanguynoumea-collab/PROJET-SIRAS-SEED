// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CritereStock } from '../../domaine/stock/filtreStock';
import type { ACompleter, Visuel } from '../../domaine/stock/syntheseTypes';
import { ACompleterCarte } from './ACompleterCarte';

afterEach(cleanup);

const visuel = (type: Exclude<CritereStock['type'], 'annee'>, nombre: number): Visuel => ({
  filtre: { statut: 'Disponible', critere: { type } },
  nombre,
});

const BASE: ACompleter = {
  disponibles: 699,
  comptes: 317,
  testes: 232,
  jamaisComptes: visuel('jamais_compte', 382),
  jamaisTestes: visuel('jamais_teste', 467),
  testsAnciens: visuel('test_ancien', 213),
  testsSansDate: visuel('test_sans_date', 3),
  especesRenseignees: 0,
  especesEnStock: 157,
};

const AUCUN: Partial<ACompleter> = {
  jamaisComptes: visuel('jamais_compte', 0),
  jamaisTestes: visuel('jamais_teste', 0),
  testsAnciens: visuel('test_ancien', 0),
  testsSansDate: visuel('test_sans_date', 0),
};

function afficher(extra: Partial<ACompleter> = {}) {
  const valeur = { ...BASE, ...extra };
  const onOuvrirStock = vi.fn();
  const rendu = render(<ACompleterCarte valeur={valeur} onOuvrirStock={onOuvrirStock} />);
  return { ...rendu, valeur, onOuvrirStock };
}

describe('ACompleterCarte', () => {
  it('trois barres', () => {
    const { container } = afficher();
    for (const texte of [
      'Lots comptés',
      '317 sur 699',
      'Lots testés',
      '232 sur 699',
      'Fiches espèce renseignées',
      '0 sur 157',
    ])
      expect(screen.getByText(texte)).toBeTruthy();
    expect(container.querySelectorAll('.jauge-neutre')).toHaveLength(3);
  });

  it('chaque lien ouvre sa liste', () => {
    const { valeur, onOuvrirStock } = afficher();
    const liens: [string, Visuel][] = [
      ['382 lots jamais comptés', valeur.jamaisComptes],
      ['467 lots jamais testés', valeur.jamaisTestes],
      ['213 lots testés il y a plus de 12 mois', valeur.testsAnciens],
      ['3 lots au test sans date', valeur.testsSansDate],
    ];
    for (const [nom, v] of liens) {
      fireEvent.click(screen.getByRole('button', { name: nom }));
      expect(onOuvrirStock).toHaveBeenLastCalledWith(v.filtre);
    }
    expect(screen.getAllByRole('button')).toHaveLength(4);
  });

  it('singulier', () => {
    afficher({
      jamaisComptes: visuel('jamais_compte', 1),
      jamaisTestes: visuel('jamais_teste', 1),
      testsAnciens: visuel('test_ancien', 1),
      testsSansDate: visuel('test_sans_date', 1),
    });
    for (const nom of [
      '1 lot jamais compté',
      '1 lot jamais testé',
      '1 lot testé il y a plus de 12 mois',
      '1 lot au test sans date',
    ])
      expect(screen.getByRole('button', { name: nom })).toBeTruthy();
  });

  it('un lien à 0 est absent ; les quatre à 0 le disent', () => {
    afficher({ testsSansDate: visuel('test_sans_date', 0) });
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.queryByText('Tous les lots sont comptés et testés')).toBeNull();
    cleanup();
    afficher(AUCUN);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Tous les lots sont comptés et testés')).toBeTruthy();
  });

  it('aucun lot disponible : pas de barre de lots ; aucune espèce en stock : pas de ligne', () => {
    const { container } = afficher({ ...AUCUN, disponibles: 0, comptes: 0, testes: 0 });
    expect(screen.getByText('Aucun lot disponible')).toBeTruthy();
    expect(screen.queryByText('Lots comptés')).toBeNull();
    expect(screen.queryByText('Tous les lots sont comptés et testés')).toBeNull();
    expect(container.querySelectorAll('.jauge')).toHaveLength(1);
    cleanup();
    afficher({ especesEnStock: 0 });
    expect(screen.queryByText('Fiches espèce renseignées')).toBeNull();
  });

  it("n'est pas une alerte : aucune icône", () => {
    const { container } = afficher();
    expect(container.querySelector('.lucide')).toBeNull();
  });
});
