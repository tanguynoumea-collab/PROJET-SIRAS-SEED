// Test décisif D-17 : le nombre écrit sur un visuel est la longueur de la liste qu'il ouvre.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { attributsV2, classeurV2, lotV2, testV2 } from '../../../tests/fabriques/classeurV2';
import { dateUtcVersSerie } from '../dates/serie';
import type { AttributsEspece, LotV2, TestV2 } from '../modele/typesV2';
import { creerContexteStock, filtrerLots } from './filtreStock';
import { calculerSynthese, visuelsDe } from './syntheseStock';
import type { Synthese } from './syntheseTypes';
import { calculerVue, type VueBase } from './vueLots';

const jour = (a: number, m: number, j: number): number =>
  dateUtcVersSerie(new Date(Date.UTC(a, m - 1, j)));
const AUJ = jour(2026, 6, 15);

const renseigne = <T>(v: T) => ({ etat: 'renseigne', valeur: v }) as const;
const illisible = { etat: 'illisible', texte: 'abc' } as const;

const ATTRIBUTS: AttributsEspece[] = [
  attributsV2(2, 'Exemplum montanum', {
    dureeConservation: renseigne(24),
    seuilMinimal: renseigne(5000),
  }),
  attributsV2(3, 'Silva specimen', { seuilMinimal: renseigne(1), famille: renseigne('Ficta') }),
  attributsV2(4, 'Folium fictum', { dureeConservation: illisible, seuilMinimal: illisible }),
  attributsV2(5, 'Ramus éxemplaris', { dureeConservation: renseigne(6) }),
  attributsV2(6, 'Semen sine lote', { seuilMinimal: renseigne(10) }),
];
/** Casse, accents et espaces variables, plus une espèce hors liste et une absente. */
const NOMS = [
  'Exemplum montanum',
  'EXEMPLUM  Montanum',
  'Silva specimen',
  'Folium fictum',
  'Ramus exemplaris',
  'Ignota extranea',
  null,
];
const DATES = [null, jour(2019, 3, 1), jour(2022, 7, 9), jour(2025, 12, 1), jour(2027, 1, 2)];
const DATES_TEST = [null, jour(2023, 5, 5), jour(2025, 6, 15), jour(2026, 4, 1)];
const ETATS: Partial<LotV2>[] = [
  { masseBruteG: 1000, masseTrieeG: 500 },
  { masseBruteG: 800, masseTrieeG: null },
  { masseBruteG: null, masseTrieeG: null },
  { masseBruteG: 100, masseTrieeG: 0 },
  { cloture: 'Éliminé' },
  { cloture: 'Fusionné' },
];

interface Tirage {
  espece: number;
  date: number;
  etat: number;
  compte: boolean;
  /** Indice dans DATES_TEST ; null : jamais testé. */
  teste: number | null;
}

interface Base {
  vue: VueBase;
  synthese: Synthese;
}

function construire(tirages: readonly Tirage[]): Base {
  const lots: LotV2[] = [];
  const tests: TestV2[] = [];
  tirages.forEach((t, i) => {
    const l = lotV2(i + 2, {
      espece: NOMS[t.espece]!,
      dateReception: DATES[t.date]!,
      ...ETATS[t.etat]!,
    });
    lots.push(l);
    const essai = (extra: Partial<TestV2>) =>
      tests.push(testV2(tests.length + 2, { identifiant: l.identifiant, ...extra }));
    if (t.compte) essai({ type: 'comptage' });
    if (t.teste !== null) {
      essai({
        type: 'germination',
        grainesParGramme: null,
        tauxGermination: 0.8,
        date: DATES_TEST[t.teste]!,
      });
    }
  });
  const vue = calculerVue(classeurV2(lots, [], tests, undefined, ATTRIBUTS));
  return { vue, synthese: calculerSynthese(vue, ATTRIBUTS, AUJ) };
}

/** 72 lots : toutes les combinaisons d'espèce, d'état et de date se croisent. */
const FIXE: Tirage[] = Array.from({ length: 72 }, (_, i) => ({
  espece: i % NOMS.length,
  date: i % DATES.length,
  etat: Math.floor(i / 7) % ETATS.length,
  compte: i % 3 === 0,
  teste: i % 4 === 3 ? null : Math.floor(i / 2) % DATES_TEST.length,
}));

function ecarts({ vue, synthese }: Base): string[] {
  const ctx = creerContexteStock(ATTRIBUTS, AUJ);
  return visuelsDe(synthese)
    .map((v) => ({ ...v, liste: filtrerLots(vue.lots, v.visuel.filtre, ctx).length }))
    .filter((v) => v.liste !== v.visuel.nombre)
    .map((v) => `${v.nom} : ${v.visuel.nombre} affiché, ${v.liste} dans la liste`);
}

function sommes({ vue, synthese }: Base) {
  const ctx = creerContexteStock(ATTRIBUTS, AUJ);
  const { stock, vieillissement } = synthese;
  if (!stock.ok || !vieillissement.ok) throw new Error('Carte en échec');
  const horsListeEnStock = filtrerLots(
    vue.lots,
    { enStock: true, critere: { type: 'hors_liste' } },
    ctx,
  ).length;
  return {
    enStock: filtrerLots(vue.lots, { enStock: true }, ctx).length,
    annees: vieillissement.valeur.histogramme.reduce((s, c) => s + c.visuel.nombre, 0),
    especes: stock.valeur.toutes.reduce((s, l) => s + l.lots, 0) + horsListeEnStock,
    listes: [...stock.valeur.avecDisponible, ...stock.valeur.sansDisponible].reduce(
      (s, l) => s + l.lots,
      horsListeEnStock,
    ),
  };
}

const tirage: fc.Arbitrary<Tirage> = fc.record({
  espece: fc.nat(NOMS.length - 1),
  date: fc.nat(DATES.length - 1),
  etat: fc.nat(ETATS.length - 1),
  compte: fc.boolean(),
  teste: fc.option(fc.nat(DATES_TEST.length - 1)),
});

describe('nombre du visuel = longueur de la liste (D-17)', () => {
  const base = construire(FIXE);

  it('la base fixe couvre tous les statuts et tous les critères', () => {
    const statuts = new Set(base.vue.lots.map((l) => l.statut));
    for (const s of ['Disponible', 'À trier', 'Masse inconnue', 'Épuisé', 'Éliminé', 'Fusionné'])
      expect(statuts).toContain(s);

    const visuels = visuelsDe(base.synthese);
    const types = new Set(visuels.map((v) => v.visuel.filtre.critere?.type));
    for (const type of [
      'jamais_compte',
      'jamais_teste',
      'test_ancien',
      'test_sans_date',
      'duree_depassee',
      'annee',
      'hors_liste',
    ] as const) {
      expect(types).toContain(type);
      // Un critère dont tous les visuels valent 0 ne prouverait rien.
      expect(
        visuels.some((v) => v.visuel.filtre.critere?.type === type && v.visuel.nombre > 0),
      ).toBe(true);
    }
    expect(visuels.some((v) => v.visuel.filtre.enStock && v.visuel.nombre > 0)).toBe(true);
    expect(visuels.some((v) => v.visuel.filtre.espece !== undefined)).toBe(true);
    expect(visuels.some((v) => v.nom.startsWith('seuil:'))).toBe(true);
  });

  it('pour chaque visuel de la base fixe', () => {
    expect(ecarts(base)).toEqual([]);
  });

  it('les colonnes et les espèces redonnent le stock', () => {
    const s = sommes(base);
    expect(s.annees).toBe(s.enStock);
    expect(s.especes).toBe(s.enStock);
    expect(s.listes).toBe(s.enStock);
  });

  it('sur des bases tirées au hasard', () => {
    fc.assert(
      fc.property(fc.array(tirage, { maxLength: 40 }), (tirages) => {
        const alea = construire(tirages);
        expect(ecarts(alea)).toEqual([]);
        const s = sommes(alea);
        expect([s.annees, s.especes, s.listes]).toEqual([s.enStock, s.enStock, s.enStock]);
      }),
      { numRuns: 100 },
    );
  });
});
