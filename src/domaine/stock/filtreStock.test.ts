import { describe, expect, it } from 'vitest';
import {
  attributsV2,
  classeurV2,
  lotV2,
  mouvementV2,
  testV2,
} from '../../../tests/fabriques/classeurV2';
import { serieDepuisIso } from '../dates/serie';
import type { AttributsEspece, LotV2, TestV2 } from '../modele/typesV2';
import {
  FILTRE_VIDE,
  ageRelatif,
  creerContexteStock,
  estEnStock,
  filtrerLots,
  nombreDeConditions,
  predicatDe,
  type CritereStock,
  type FiltreStock,
} from './filtreStock';
import { calculerVue, type VueBase } from './vueLots';

const s = (iso: string): number => serieDepuisIso(iso)!;
const AUJOURDHUI = s('2026-12-30');

const ESPECES: AttributsEspece[] = [
  attributsV2(2, 'Exemplum montanum', { dureeConservation: { etat: 'renseigne', valeur: 24 } }),
  attributsV2(3, 'Silva specimen', { dureeConservation: { etat: 'renseigne', valeur: 12 } }),
  attributsV2(4, 'Folium fictum'),
  attributsV2(5, 'Genus illisibile', {
    dureeConservation: { etat: 'illisible', texte: 'deux ans' },
  }),
];

/** Lot `ligne`, identifiant EXA-(250000 + ligne). */
const lot = (ligne: number, extra: Partial<LotV2> = {}): LotV2 => lotV2(ligne, extra);
const id = (ligne: number): string => `EXA-${250000 + ligne}`;
const germination = (ligne: number, surLot: number, date: number | null): TestV2 =>
  testV2(ligne, {
    identifiant: id(surLot),
    date,
    type: 'germination',
    grainesParGramme: null,
    tauxGermination: 0.5,
  });

function preparer(
  lots: LotV2[],
  tests: TestV2[] = [],
  epuises: number[] = [],
): { vue: VueBase; lignes: (f: FiltreStock) => number[] } {
  const mouvements = epuises.map((l, i) =>
    mouvementV2(i + 2, { identifiant: id(l), masseG: 500, porteSur: 'trié' }),
  );
  const vue = calculerVue(classeurV2(lots, mouvements, tests));
  const ctx = creerContexteStock(ESPECES, AUJOURDHUI);
  return { vue, lignes: (f) => filtrerLots(vue.lots, f, ctx).map((l) => l.ligne) };
}

const critere = (c: CritereStock): FiltreStock => ({ critere: c });
const trier = (n: number[]): number[] => [...n].sort((a, b) => a - b);

describe('filtre vide et conditions', () => {
  it('rend la même référence de tableau sans condition', () => {
    const { vue } = preparer([lot(2), lot(3)]);
    const ctx = creerContexteStock(ESPECES, AUJOURDHUI);
    expect(filtrerLots(vue.lots, FILTRE_VIDE, ctx)).toBe(vue.lots);
    expect(Object.isFrozen(FILTRE_VIDE)).toBe(true);
  });

  it('compte une condition par champ', () => {
    expect(nombreDeConditions(FILTRE_VIDE)).toBe(0);
    expect(
      nombreDeConditions({
        statut: 'Disponible',
        espece: 'Silva specimen',
        enStock: true,
        critere: { type: 'jamais_teste' },
      }),
    ).toBe(4);
  });

  it('`enStock` écarte les lots épuisés et clôturés', () => {
    const { vue, lignes } = preparer(
      [
        lot(2),
        lot(3, { masseTrieeG: null }),
        lot(4, { masseTrieeG: null, masseBruteG: null }),
        lot(5),
        lot(6, { cloture: 'Éliminé' }),
      ],
      [],
      [5],
    );
    expect(vue.lots.map((l) => l.famille).sort()).toEqual(
      ['a_trier', 'cloture', 'disponible', 'epuise', 'masse_inconnue'].sort(),
    );
    expect(trier(lignes({ enStock: true }))).toEqual([2, 3, 4]);
    expect(trier(vue.lots.filter(estEnStock).map((l) => l.ligne))).toEqual([2, 3, 4]);
  });

  it('compare l’espèce normalisée', () => {
    const { lignes } = preparer([
      lot(2, { espece: 'silva specimen' }),
      lot(3),
      lot(4, { espece: null }),
    ]);
    expect(lignes({ espece: 'Silva  Spécimen' })).toEqual([2]);
  });

  it('cumule statut, critère, enStock, espèce et année', () => {
    const { lignes } = preparer(
      [
        lot(2, { dateReception: s('2023-05-01') }),
        lot(3, { dateReception: s('2023-05-02'), masseTrieeG: null }),
        lot(4, { dateReception: s('2024-05-01'), espece: 'Silva specimen' }),
        lot(5, { dateReception: s('2023-05-03') }),
        lot(6, { dateReception: s('2024-05-02'), espece: 'Silva specimen' }),
      ],
      [germination(2, 2, s('2026-01-01'))],
      [5, 6],
    );
    expect(lignes({ statut: 'Disponible', critere: { type: 'jamais_teste' } })).toEqual([4]);
    expect(trier(lignes({ enStock: true, espece: 'Silva specimen' }))).toEqual([4]);
    expect(trier(lignes({ enStock: true, critere: { type: 'annee', annee: 2023 } }))).toEqual([
      2, 3,
    ]);
  });
});

describe('critères de test et de comptage', () => {
  const lots = [2, 3, 4, 5, 6].map((l) => lot(l));
  const tests = [
    germination(2, 2, s('2025-12-30')), // 12 mois pile
    germination(3, 3, s('2025-12-29')), // un jour de plus
    germination(4, 4, s('2027-02-01')), // date future
    germination(5, 5, null),
    testV2(6, { identifiant: id(6), type: 'comptage' }),
  ];
  const { lignes } = preparer(lots, tests);

  it('jamais_compte', () => {
    expect(trier(lignes(critere({ type: 'jamais_compte' })))).toEqual([2, 3, 4, 5]);
  });

  it('jamais_teste', () => {
    expect(lignes(critere({ type: 'jamais_teste' }))).toEqual([6]);
  });

  it('test_ancien : 12 mois pile est récent, un jour de plus non', () => {
    expect(lignes(critere({ type: 'test_ancien' }))).toEqual([3]);
  });

  it('test_sans_date est une catégorie à part', () => {
    expect(lignes(critere({ type: 'test_sans_date' }))).toEqual([5]);
  });

  it('sur les lots Disponible : jamais testés + anciens + sans date + récents = total', () => {
    const compte = (c: CritereStock): number => lignes({ statut: 'Disponible', critere: c }).length;
    const recents = [2, 4].length;
    expect(
      compte({ type: 'jamais_teste' }) +
        compte({ type: 'test_ancien' }) +
        compte({ type: 'test_sans_date' }) +
        recents,
    ).toBe(lignes({ statut: 'Disponible' }).length);
  });
});

describe('annee et hors_liste', () => {
  it('annee ne regarde que la date de réception ; null vise les lots sans date', () => {
    const { lignes } = preparer([
      lot(2, { dateReception: s('2023-07-01'), numeroLot: '250002' }),
      lot(3, { dateReception: null, numeroLot: '230003' }),
      lot(4, { dateReception: s('2031-01-01') }),
    ]);
    expect(lignes(critere({ type: 'annee', annee: 2023 }))).toEqual([2]);
    expect(lignes(critere({ type: 'annee', annee: null }))).toEqual([3]);
    expect(lignes(critere({ type: 'annee', annee: 2031 }))).toEqual([4]);
    expect(lignes(critere({ type: 'annee', annee: 2025 }))).toEqual([]);
  });

  it('hors_liste : espèce absente de TabEspeces ou non renseignée', () => {
    const { lignes } = preparer([
      lot(2),
      lot(3, { espece: 'Ignota incerta' }),
      lot(4, { espece: null }),
      lot(5, { espece: 'FOLIUM  fictum' }),
    ]);
    expect(trier(lignes(critere({ type: 'hors_liste' })))).toEqual([3, 4]);
  });
});

describe('duree_depassee et âge relatif', () => {
  const duree = critere({ type: 'duree_depassee' });

  it('trie par rapport décroissant, puis réception la plus ancienne, puis ligne', () => {
    const { lignes } = preparer([
      // 24 mois : 36 mois écoulés, rapport 1,5.
      lot(2, { dateReception: s('2023-12-30') }),
      // 12 mois : 36 mois écoulés, rapport 3.
      lot(3, { dateReception: s('2023-12-30'), espece: 'Silva specimen' }),
      // 12 mois : 18 mois écoulés, rapport 1,5, reçu après la ligne 2.
      lot(4, { dateReception: s('2025-06-30'), espece: 'Silva specimen' }),
      // Jumeau de la ligne 2 : départage par la ligne.
      lot(5, { dateReception: s('2023-12-30') }),
    ]);
    expect(lignes(duree)).toEqual([3, 2, 5, 4]);
  });

  it('exclut la durée pile, la durée absente ou illisible, le hors liste et le sans date', () => {
    const { lignes } = preparer([
      lot(2, { dateReception: s('2024-12-30') }),
      lot(3, { dateReception: s('2024-12-29') }),
      lot(4, { dateReception: s('2000-01-01'), espece: 'Folium fictum' }),
      lot(5, { dateReception: s('2000-01-01'), espece: 'Genus illisibile' }),
      lot(6, { dateReception: s('2000-01-01'), espece: 'Ignota incerta' }),
      lot(7, { dateReception: null }),
    ]);
    expect(lignes(duree)).toEqual([3]);
  });

  it('donne l’âge en mois entiers, le rapport exact et le dépassement', () => {
    const { vue } = preparer([
      lot(2, { dateReception: s('2024-12-30') }),
      lot(3, { dateReception: s('2025-12-15') }),
      lot(4, { dateReception: null }),
    ]);
    const ctx = creerContexteStock(ESPECES, AUJOURDHUI);
    const age = (l: number) => ageRelatif(vue.parLigne.get(l)!, ctx);
    expect(age(2)).toEqual({ ageMois: 24, dureeMois: 24, rapport: 1, depassee: false });
    expect(age(3)?.ageMois).toBe(12);
    expect(age(3)?.rapport).toBeGreaterThan(0.5);
    expect(age(3)?.depassee).toBe(false);
    expect(age(4)).toBeNull();
    expect(predicatDe(duree, ctx)(vue.parLigne.get(2)!)).toBe(false);
  });

  it('retient la première ligne de TabEspeces pour un nom en double', () => {
    const ctx = creerContexteStock([...ESPECES, attributsV2(9, 'EXEMPLUM Montanum')], AUJOURDHUI);
    expect(ctx.especes.get('exemplum montanum')?.ligne).toBe(2);
  });
});
