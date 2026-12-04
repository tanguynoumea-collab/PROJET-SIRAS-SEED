import { describe, expect, it } from 'vitest';
import type { Classeur, Lot, Sortie } from '../modele/types';
import { dateUtcVersSerie } from '../dates/serie';
import { normaliserRemarque } from '../stock/stock';
import { indexerLots } from './indexer';
import { normaliserTexte } from './normaliser';
import { rechercher } from './rechercher';

const d = (a: number, m: number, j: number): number =>
  dateUtcVersSerie(new Date(Date.UTC(a, m - 1, j)));

function lot(ligne: number, numeroLot: string, extra: Partial<Lot> = {}): Lot {
  return {
    ligne,
    numeroLot,
    espece: null,
    dateReception: null,
    lieuCollecte: null,
    client: null,
    collecteur: null,
    masseBruteG: null,
    masseTrieeG: 1000,
    dateComptage: null,
    grainesParGramme: null,
    dateGermination: null,
    tauxGermination: null,
    remarques: null,
    ...extra,
  };
}

const sortie = (ligne: number, numeroLot: string, poids: number): Sortie => ({
  ligne,
  numeroLot,
  dateSortie: null,
  poidsFourniG: poids,
  destination: null,
  remarques: null,
});

function classeur(): Classeur {
  return {
    listes: {
      especes: [
        { nomLatin: 'Agathis lanceolata', code: 'AGLA' },
        { nomLatin: 'Araucaria columnaris', code: 'ARCO' },
      ],
      sites: [],
      clients: [],
      collecteurs: [],
      lieuxStockage: [],
      destinations: [],
    },
    lots: [
      lot(2, '190101', {
        espece: 'Agathis lanceolata',
        dateReception: d(2019, 3, 4),
        lieuCollecte: 'Yaté',
        client: 'Routine',
      }),
      lot(3, '200101', { espece: 'Agathis lanceolata', dateReception: d(2020, 1, 6) }),
      lot(4, '190502', { espece: 'Araucaria columnaris', dateReception: d(2019, 12, 30) }),
      lot(5, '264903', { espece: 'Araucaria columnaris', dateReception: d(2026, 12, 1) }),
      lot(6, '264903', { espece: 'Autre', dateReception: d(2026, 12, 2) }),
      lot(7, 'ANCIEN', { espece: 'Agathis lanceolata' }),
      lot(8, '210101', { espece: 'Agathis lanceolata', dateReception: d(2020, 12, 28) }),
    ],
    sorties: [sortie(2, '190101', 100), sortie(3, '190101', 50)],
    schemas: {} as Classeur['schemas'],
    premiereLigneLibre: { stock: null, sorties: null },
  };
}

const lignes = (q: string): number[] => rechercher(indexerLots(classeur()), q).map((l) => l.ligne);

describe('normalisation', () => {
  it('normalise accents, casse, apostrophes et espaces', () => {
    expect(normaliserTexte('Agathis  Lanceolata’s')).toBe("agathis lanceolata's");
    expect(normaliserRemarque('Éliminé')).toBe('elimine');
  });
});

describe('index', () => {
  it('trie par date décroissante, sans date en dernier', () => {
    const idx = indexerLots(classeur());
    expect(idx.lignes.map((l) => l.ligne)).toEqual([6, 5, 8, 3, 4, 2, 7]);
  });
  it('calcule le code, le stock et les doublons', () => {
    const idx = indexerLots(classeur());
    expect(idx.parLigne.get(2)?.code).toBe('AGLA');
    expect(idx.parLigne.get(6)?.code).toBeNull();
    expect(idx.parLigne.get(2)?.libelleStock).toBe('850 g');
    expect(idx.parLigne.get(5)?.numeroEnDouble).toBe(true);
    expect(idx.parLigne.get(2)?.numeroEnDouble).toBe(false);
    expect(idx.parLigne.get(5)?.numeroGroupe).toBe('26 49 03');
    expect(idx.parLigne.get(7)?.numeroGroupe).toBe('ANCIEN');
  });
  it('annees = année de réception et année du numéro', () => {
    const idx = indexerLots(classeur());
    expect([...(idx.parLigne.get(3)?.annees ?? [])].sort()).toEqual([2020]);
    expect([...(idx.parLigne.get(8)?.annees ?? [])].sort()).toEqual([2020, 2021]);
  });
});

describe('rechercher', () => {
  it('requête vide = tout', () => {
    expect(lignes('')).toEqual([6, 5, 8, 3, 4, 2, 7]);
  });
  it('un seul jeton année = filtre année, jamais préfixe', () => {
    expect(lignes('2019').sort()).toEqual([2, 4]);
    expect(lignes('2021')).toEqual([8]);
  });
  it('préfixe de numéro, avec ou sans espaces', () => {
    expect(lignes('26 49')).toEqual([6, 5]);
    expect(lignes('264903')).toEqual([6, 5]);
    expect(lignes('26 49 03')).toEqual([6, 5]);
    expect(lignes('264')).toEqual([6, 5]);
    expect(lignes('2649')).toEqual([6, 5]);
  });
  it('jetons en ET, insensible aux accents et à la casse', () => {
    expect(lignes('agathis 2019')).toEqual([2]);
    expect(lignes('Agathis')).toEqual(lignes('ágathis'));
    expect(lignes('AGLA')).toEqual(lignes('agathis'));
    expect(lignes('yate routine')).toEqual([2]);
  });
});
