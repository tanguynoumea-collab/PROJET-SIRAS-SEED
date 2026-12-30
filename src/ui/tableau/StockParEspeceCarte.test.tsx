// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dateUtcVersSerie } from '../../domaine/dates/serie';
import type { LigneEspece, StockParEspece } from '../../domaine/stock/syntheseTypes';
import { StockParEspeceCarte } from './StockParEspeceCarte';

afterEach(cleanup);

// Espèces et quantités inventées.
function ligne(espece: string, options: Partial<LigneEspece> = {}): LigneEspece {
  const disponibles = options.disponibles ?? 1;
  const aTrier = options.aTrier ?? 0;
  const masseInconnue = options.masseInconnue ?? 0;
  const lots = disponibles + aTrier + masseInconnue;
  return {
    cle: espece.toLowerCase(),
    ligne: 2,
    espece,
    code: null,
    disponibles,
    aTrier,
    masseInconnue,
    lots,
    trieG: 100,
    brutG: null,
    plants: { calculable: false, lotsDisponibles: disponibles },
    visuel: { filtre: { espece, enStock: true }, nombre: lots },
    ...options,
  };
}

const silva = ligne('Silva specimen', {
  code: 'SIL',
  disponibles: 21,
  aTrier: 2,
  trieG: 940,
  brutG: 2100,
  plants: {
    calculable: true,
    nombre: 9700,
    lotsCalcules: 21,
    lotsDisponibles: 21,
    plusAncienTest: dateUtcVersSerie(new Date(Date.UTC(2023, 2, 1))),
  },
});

function stock(options: Partial<StockParEspece> = {}): StockParEspece {
  const avecDisponible = options.avecDisponible ?? [silva];
  const sansDisponible = options.sansDisponible ?? [];
  return {
    avecDisponible,
    sansDisponible,
    toutes: [...avecDisponible, ...sansDisponible],
    horsListe: { filtre: { enStock: true, critere: { type: 'hors_liste' } }, nombre: 0 },
    lotsEnStock: [...avecDisponible, ...sansDisponible].reduce((n, l) => n + l.lots, 0),
    plusDeLots: null,
    ...options,
  };
}

function afficher(s: StockParEspece = stock()) {
  const onOuvrirStock = vi.fn();
  const onOuvrirEspece = vi.fn();
  const rendu = render(
    <StockParEspeceCarte
      stock={s}
      onOuvrirStock={onOuvrirStock}
      onOuvrirEspece={onOuvrirEspece}
    />,
  );
  return { ...rendu, onOuvrirStock, onOuvrirEspece };
}

/** Les milliers sont séparés par une espace fine insécable. */
const texte = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ');
const details = (c: HTMLElement) => [...c.querySelectorAll('.espece-detail')].map(texte);
const chercher = (valeur: string) =>
  fireEvent.change(screen.getByRole('searchbox', { name: 'Trouver une espèce' }), {
    target: { value: valeur },
  });

const plants = (plusAncienTest: number | null, nombre = 9700) =>
  ligne('Silva specimen', {
    disponibles: 21,
    aTrier: 2,
    plants: {
      calculable: true,
      nombre,
      lotsCalcules: 21,
      lotsDisponibles: 21,
      plusAncienTest,
    },
  });

describe('StockParEspeceCarte', () => {
  it('compte les espèces qui ont un lot disponible et pose la légende', () => {
    const { container } = afficher();
    expect(screen.getByRole('heading', { name: 'Stock par espèce' })).toBeTruthy();
    expect(screen.getByText('1 espèce avec un lot disponible')).toBeTruthy();
    expect(texte(container.querySelector('.legende-sachets'))).toContain('1 sachet = 1 lot');
  });

  it('montre dix lignes, puis les douze', () => {
    const douze = Array.from({ length: 12 }, (_, i) => ligne(`Planta ${i + 1}`));
    afficher(stock({ avecDisponible: douze }));
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Afficher plus' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(12);
  });

  it('nomme la planche et ouvre le Stock avec le filtre du visuel', () => {
    const { onOuvrirStock, container } = afficher();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Voir les 23 lots de Silva specimen : 21 disponibles, 2 à trier',
      }),
    );
    expect(onOuvrirStock).toHaveBeenCalledExactlyOnceWith(silva.visuel.filtre);
    expect(container.querySelectorAll('.espece-planche .sachet-plein')).toHaveLength(23);
    expect(container.querySelectorAll('.espece-planche .sachet-contour')).toHaveLength(2);
  });

  it('dit le singulier et la masse inconnue dans le nom de la planche', () => {
    afficher(
      stock({
        avecDisponible: [
          ligne('Silva specimen'),
          ligne('Herba ficta', { disponibles: 1, masseInconnue: 3 }),
        ],
      }),
    );
    expect(
      screen.getByRole('button', { name: 'Voir le lot de Silva specimen : 1 disponible' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'Voir les 4 lots de Herba ficta : 1 disponible, 3 de masse inconnue',
      }),
    ).toBeTruthy();
  });

  it('écrit les grammes triés et le brut à part', () => {
    const { container } = afficher();
    expect(texte(container.querySelector('.espece-grammes'))).toBe('940 g+ 2 100 g brut');
  });

  it('masse triée inconnue : un tiret, jamais 0 g, et pas de brut nul', () => {
    const { container } = afficher(
      stock({ avecDisponible: [ligne('Silva specimen', { trieG: null, brutG: 0 })] }),
    );
    expect(texte(container.querySelector('.espece-grammes'))).toBe('—');
  });

  it('écrit les plants, leur couverture et l’ancienneté des tests', () => {
    const { container } = afficher();
    expect(details(container)).toEqual([
      '23 lots · ≈ 9 700 plants, estimation haute, calculée sur 21 lots sur 21, test le plus ancien : mars 2023',
    ]);
  });

  it('dit pourquoi les plants ne sont pas calculables', () => {
    const { container } = afficher(
      stock({ avecDisponible: [ligne('Planta minuscula', { disponibles: 9 })] }),
    );
    expect(details(container)).toEqual([
      '9 lots · Plants non calculables : aucun lot à la fois compté et testé',
    ]);
  });

  it('sans test daté, la ligne s’arrête à la couverture', () => {
    const { container } = afficher(stock({ avecDisponible: [plants(null)] }));
    expect(details(container)[0]).toMatch(/calculée sur 21 lots sur 21$/);
  });

  it.each([1, 31])('un test du %i mars 2023 se lit « mars 2023 »', (jour) => {
    const serie = dateUtcVersSerie(new Date(Date.UTC(2023, 2, jour)));
    const { container } = afficher(stock({ avecDisponible: [plants(serie)] }));
    expect(details(container)[0]).toContain('test le plus ancien : mars 2023');
  });

  it('zéro plant calculé reste un nombre', () => {
    const { container } = afficher(stock({ avecDisponible: [plants(null, 0)] }));
    expect(details(container)[0]).toContain('≈ 0 plant, estimation haute, ');
  });

  it('le nom est un bouton vers la fiche, distinct de la planche', () => {
    const { container, onOuvrirEspece, onOuvrirStock } = afficher(
      stock({ avecDisponible: [{ ...silva, ligne: 7 }] }),
    );
    const nom = screen.getByRole('button', { name: 'Ouvrir la fiche de Silva specimen' });
    expect(nom.textContent).toBe('Silva specimen');
    expect(nom.className).toBe('espece-nom');
    expect(nom.contains(container.querySelector('.espece-planche'))).toBe(false);
    fireEvent.click(nom);
    expect(onOuvrirEspece).toHaveBeenCalledExactlyOnceWith(7);
    expect(onOuvrirStock).not.toHaveBeenCalled();
  });

  it('trouve une espèce sans lot : « Aucun lot en stock », sans planche', () => {
    const vide = ligne('Herba absens', { disponibles: 0, trieG: null });
    const { container, onOuvrirEspece } = afficher(
      stock({ toutes: [silva, { ...vide, ligne: 9 }] }),
    );
    chercher('herba');
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la fiche de Herba absens' }));
    expect(onOuvrirEspece).toHaveBeenCalledExactlyOnceWith(9);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('Aucun lot en stock')).toBeTruthy();
    expect(container.querySelector('.espece-planche')).toBeNull();
  });

  it('cherche aussi le code, et classe par lots puis par nom', () => {
    const toutes = [
      ligne('Planta beta', { disponibles: 1 }),
      ligne('Planta alpha', { disponibles: 1 }),
      ligne('Planta gamma', { disponibles: 5 }),
      silva,
    ];
    const { container } = afficher(stock({ toutes }));
    const noms = () => [...container.querySelectorAll('.espece-nom')].map((e) => e.textContent);
    chercher('planta');
    expect(noms()).toEqual(['Planta gamma', 'Planta alpha', 'Planta beta']);
    chercher('sil');
    expect(noms()).toEqual(['Silva specimen']);
  });

  it('recherche sans résultat : le dit et s’efface', () => {
    afficher();
    chercher('xyz');
    expect(screen.getByText('Aucune espèce pour "xyz"')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Effacer la recherche' }));
    expect(screen.getByRole('button', { name: /Voir les 23 lots/ })).toBeTruthy();
  });

  it('replie les espèces sans lot disponible', () => {
    const sans = Array.from({ length: 60 }, (_, i) =>
      ligne(`Herba ${i + 1}`, { disponibles: 0, aTrier: 1, trieG: null, brutG: 5 }),
    );
    afficher(stock({ sansDisponible: sans }));
    const repli = screen.getByRole('button', {
      name: '60 espèces sans lot disponible (à trier ou masse inconnue)',
    });
    expect(repli.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Herba 1')).toBeNull();
    fireEvent.click(repli);
    expect(repli.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Herba 1')).toBeTruthy();
    expect(document.getElementById(repli.getAttribute('aria-controls') ?? '')).not.toBeNull();
  });

  it('ouvre les lots hors liste, absents s’il n’y en a pas', () => {
    afficher();
    expect(screen.queryByRole('button', { name: /pas dans la liste/ })).toBeNull();
    cleanup();

    const horsListe = {
      filtre: { enStock: true as const, critere: { type: 'hors_liste' as const } },
      nombre: 25,
    };
    const { onOuvrirStock } = afficher(stock({ horsListe }));
    fireEvent.click(
      screen.getByRole('button', { name: '25 lots dont l’espèce n’est pas dans la liste' }),
    );
    expect(onOuvrirStock).toHaveBeenCalledExactlyOnceWith(horsListe.filtre);
  });

  it('aucun lot disponible mais des lots en stock : le dit et garde le pied', () => {
    const sans = [ligne('Herba ficta', { disponibles: 0, aTrier: 2, trieG: null })];
    afficher(stock({ avecDisponible: [], sansDisponible: sans }));
    expect(screen.getByText('Aucun lot disponible pour l’instant')).toBeTruthy();
    expect(screen.getByRole('button', { name: /1 espèce sans lot disponible/ })).toBeTruthy();
  });

  it('aucun lot en stock', () => {
    afficher(stock({ avecDisponible: [] }));
    expect(screen.getByText('Aucun lot en stock')).toBeTruthy();
    expect(screen.queryByRole('listitem')).toBeNull();
  });
});
