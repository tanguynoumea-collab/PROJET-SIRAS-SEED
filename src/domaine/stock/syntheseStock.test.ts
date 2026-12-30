import { describe, expect, it, vi } from 'vitest';
import {
  attributsV2,
  classeurV2,
  lotV2,
  mouvementV2,
  testV2,
} from '../../../tests/fabriques/classeurV2';
import { dateUtcVersSerie } from '../dates/serie';
import type { AttributsEspece, LotV2, MouvementV2, TestV2 } from '../modele/typesV2';
import { calculerSynthese, visuelsDe } from './syntheseStock';
import type { Carte, Synthese } from './syntheseTypes';
import { calculerVue } from './vueLots';

const jour = (a: number, m: number, j: number): number =>
  dateUtcVersSerie(new Date(Date.UTC(a, m - 1, j)));
const AUJ = jour(2026, 6, 15);

const A = 'Exemplum montanum';
const B = 'Silva specimen';
const C = 'Folium fictum';

function lot(ligne: number, extra: Partial<LotV2> = {}): LotV2 {
  return lotV2(ligne, { dateReception: jour(2025, 1, 10), ...extra });
}
/** Test rattaché au lot de la ligne donnée. */
function essai(ligne: number, lotLigne: number, extra: Partial<TestV2>): TestV2 {
  return testV2(ligne, { identifiant: `EXA-${250000 + lotLigne}`, ...extra });
}
const comptage = (ligne: number, lotLigne: number, valeur: number): TestV2 =>
  essai(ligne, lotLigne, { type: 'comptage', grainesParGramme: valeur });
const germination = (
  ligne: number,
  lotLigne: number,
  taux: number,
  date: number | null = jour(2026, 1, 10),
): TestV2 =>
  essai(ligne, lotLigne, {
    type: 'germination',
    grainesParGramme: null,
    tauxGermination: taux,
    date,
  });

function synthese(
  lots: LotV2[],
  options: {
    attributs?: AttributsEspece[];
    tests?: TestV2[];
    mouvements?: MouvementV2[];
  } = {},
): Synthese {
  const attributs = options.attributs ?? [attributsV2(2, A)];
  const vue = calculerVue(
    classeurV2(lots, options.mouvements ?? [], options.tests ?? [], undefined, attributs),
  );
  return calculerSynthese(vue, attributs, AUJ);
}

function valeur<T>(c: Carte<T>): T {
  if (!c.ok) throw new Error('Carte en échec');
  return c.valeur;
}
const ligneDe = (s: Synthese, espece: string) =>
  valeur(s.stock).toutes.find((l) => l.espece === espece)!;

const renseigne = <T>(v: T) => ({ etat: 'renseigne', valeur: v }) as const;
const illisible = { etat: 'illisible', texte: 'abc' } as const;
const seuil = (g: number) => ({ seuilMinimal: renseigne(g) });
const duree = (m: number) => ({ dureeConservation: renseigne(m) });

describe('stock par espèce', () => {
  it('sépare le trié des lots disponibles et le brut des lots à trier', () => {
    const s = synthese(
      [
        lot(2, { masseTrieeG: 0.1 }),
        lot(3, { masseTrieeG: 0.2 }),
        lot(4, { masseTrieeG: null, masseBruteG: 1000 }),
      ],
      {
        mouvements: [mouvementV2(2, { identifiant: 'EXA-250004', porteSur: 'brut', masseG: 100 })],
      },
    );
    expect(ligneDe(s, A)).toMatchObject({
      disponibles: 2,
      aTrier: 1,
      masseInconnue: 0,
      lots: 3,
      trieG: 0.3,
      brutG: 900,
    });
  });

  it('ne change jamais une masse inconnue en grammes', () => {
    const s = synthese([lot(2, { masseTrieeG: null, masseBruteG: null })]);
    expect(ligneDe(s, A)).toMatchObject({ masseInconnue: 1, lots: 1, trieG: null, brutG: null });
  });

  it('arrondit les plants une seule fois, sur la somme', () => {
    const lots = [2, 3, 4].map((n) => lot(n, { masseTrieeG: 10.3 }));
    const tests = [2, 3, 4].flatMap((n) => [
      comptage(n * 2, n, 7),
      germination(n * 2 + 1, n, 0.85, jour(2023 + n - 2, 3, 1)),
    ]);
    expect(ligneDe(synthese(lots, { tests }), A).plants).toEqual({
      calculable: true,
      nombre: 184,
      lotsCalcules: 3,
      lotsDisponibles: 3,
      plusAncienTest: jour(2023, 3, 1),
    });
  });

  it('donne 0 plant pour un taux de 0 %, et « non calculable » sans test', () => {
    const connu = synthese([lot(2), lot(3)], {
      tests: [comptage(2, 2, 7), germination(3, 2, 0, null)],
    });
    expect(ligneDe(connu, A).plants).toEqual({
      calculable: true,
      nombre: 0,
      lotsCalcules: 1,
      lotsDisponibles: 2,
      plusAncienTest: null,
    });
    const jamaisTeste = synthese([lot(2)], { tests: [comptage(2, 2, 7)] });
    expect(ligneDe(jamaisTeste, A).plants).toEqual({ calculable: false, lotsDisponibles: 1 });
  });

  it('classe les espèces par nombre de lots, et garde à part celles sans lot disponible', () => {
    const attributs = [attributsV2(2, A), attributsV2(3, B), attributsV2(4, C)];
    const s = synthese(
      [
        lot(2),
        lot(3, { espece: B }),
        lot(4, { espece: B }),
        lot(5, { espece: C, masseTrieeG: null }),
        lot(6, { espece: 'Ignota extranea' }),
        lot(7, { espece: 'Ignota extranea', cloture: 'Éliminé' }),
      ],
      { attributs },
    );
    const stock = valeur(s.stock);
    expect(stock.avecDisponible.map((l) => l.espece)).toEqual([B, A]);
    expect(stock.sansDisponible.map((l) => l.espece)).toEqual([C]);
    expect(stock.toutes.map((l) => l.espece)).toEqual([A, C, B]);
    expect(stock.horsListe.nombre).toBe(2);
    expect(stock.lotsEnStock).toBe(5);
    expect(stock.plusDeLots).toEqual({ ligne: 3, espece: B, lots: 2 });
    expect(stock.toutes.map((l) => l.ligne)).toEqual([2, 4, 3]);
    expect(ligneDe(s, B).visuel).toEqual({ filtre: { espece: B, enStock: true }, nombre: 2 });
  });

  it('garde la première ligne d’un nom répété et les espèces sans lot', () => {
    const attributs = [
      attributsV2(2, A, { code: 'UN' }),
      attributsV2(3, 'EXEMPLUM  MONTANUM', { code: 'DEUX' }),
      attributsV2(4, B),
    ];
    const stock = valeur(synthese([], { attributs }).stock);
    expect(stock.toutes.map((l) => [l.espece, l.code, l.lots, l.trieG])).toEqual([
      [A, 'UN', 0, null],
      [B, null, 0, null],
    ]);
    expect(stock.plusDeLots).toBeNull();
  });
});

describe('sous le seuil', () => {
  it('compare strictement, garde les espèces à 0 g ou sans lot, et classe par rapport', () => {
    const D = 'Ramus exemplaris';
    const E = 'Semen notum';
    const attributs = [
      attributsV2(2, A, seuil(500)),
      attributsV2(3, B, seuil(500)),
      attributsV2(4, C, seuil(10)),
      attributsV2(5, D, seuil(10)),
      attributsV2(6, E),
    ];
    const s = synthese(
      [
        lot(2, { masseTrieeG: 499.999 }),
        // 500 pile : pas sous le seuil.
        lot(3, { espece: B, masseTrieeG: 500 }),
        lot(4, { espece: C, masseTrieeG: null }),
      ],
      { attributs },
    );
    const carte = valeur(s.sousSeuil);
    expect(carte.suivies).toBe(4);
    expect(carte.sous.map((l) => l.espece)).toEqual([C, D, A]);
    expect(carte.sous[0]).toMatchObject({ trieG: 0, seuilG: 10, rapport: 0, aVerifier: true });
    expect(carte.sous[0]!.visuel).toEqual({ filtre: { espece: C, enStock: true }, nombre: 1 });
    expect(carte.sous[1]).toMatchObject({ aVerifier: false, visuel: null });
    expect(carte.sous[2]!.trieG).toBe(499.999);
    expect(carte.sous.map((l) => l.ligne)).toEqual([4, 5, 2]);
  });

  it('nomme un seuil illisible sans suivre l’espèce', () => {
    const attributs = [
      attributsV2(2, B, { seuilMinimal: illisible }),
      attributsV2(3, A, { seuilMinimal: illisible }),
    ];
    expect(valeur(synthese([], { attributs }).sousSeuil)).toEqual({
      suivies: 0,
      sous: [],
      illisibles: [A, B],
    });
  });
});

describe('ce qui vieillit', () => {
  it('ne liste que les durées dépassées, du plus grand rapport au plus petit', () => {
    const attributs = [attributsV2(2, A, duree(24)), attributsV2(3, B)];
    const s = synthese(
      [
        // 24 mois pile : pas dépassé.
        lot(2, { dateReception: jour(2024, 6, 15) }),
        lot(3, { dateReception: jour(2024, 6, 14) }),
        lot(4, { dateReception: jour(2022, 6, 15) }),
        lot(5, { espece: B, dateReception: jour(2010, 1, 1) }),
      ],
      { attributs },
    );
    const carte = valeur(s.vieillissement);
    expect(carte.depasses.map((l) => l.ligne)).toEqual([4, 3]);
    expect(carte.depasses[0]).toMatchObject({ espece: A, ageMois: 48, dureeMois: 24, rapport: 2 });
    expect(carte.visuelDepasses.nombre).toBe(2);
    expect([...carte.rapports.keys()].sort()).toEqual([2, 3, 4]);
    expect(carte.rapports.get(2)).toBe(1);
    expect(carte.especesSuivies).toBe(1);
    expect(carte.especesSansDuree).toEqual([
      { cle: 'silva specimen', ligne: 3, espece: B, lots: 1, illisible: false },
    ]);
  });

  it('remplit les années sans lot et met « sans date » en dernier', () => {
    const s = synthese([
      lot(2, { dateReception: jour(2023, 5, 1) }),
      lot(3, { dateReception: jour(2020, 5, 1) }),
      lot(4, { dateReception: null }),
    ]);
    const h = valeur(s.vieillissement).histogramme;
    expect(h.map((c) => [c.annee, c.visuel.nombre])).toEqual([
      [2020, 1],
      [2021, 0],
      [2022, 0],
      [2023, 1],
      [null, 1],
    ]);
  });

  it('compte une date future dans son année, sans colonne « sans date » inutile', () => {
    const s = synthese([lot(2, { dateReception: jour(2027, 1, 2) })]);
    expect(valeur(s.vieillissement).histogramme.map((c) => c.annee)).toEqual([2027]);
    expect(valeur(synthese([]).vieillissement).histogramme).toEqual([]);
  });

  it('nomme les durées illisibles', () => {
    const attributs = [attributsV2(2, A, { dureeConservation: illisible })];
    const carte = valeur(synthese([lot(2)], { attributs }).vieillissement);
    expect(carte).toMatchObject({ especesSuivies: 0, illisibles: [A] });
    expect(carte.especesSansDuree).toEqual([
      { cle: 'exemplum montanum', ligne: 2, espece: A, lots: 1, illisible: true },
    ]);
  });

  it('liste les espèces en stock sans durée valide, par nombre de lots puis nom', () => {
    const D = 'Ramus exemplaris';
    // Aucune durée renseignée : la liste existe quand même (D-28). D n'a aucun lot.
    const sans = [attributsV2(2, B), attributsV2(3, A), attributsV2(4, C), attributsV2(5, D)];
    const lots = [lot(2), lot(3, { espece: B }), lot(4, { espece: C }), lot(5, { espece: C })];
    const carte = valeur(synthese(lots, { attributs: sans }).vieillissement);
    expect(carte.especesSansDuree.map((e) => [e.espece, e.ligne, e.lots])).toEqual([
      [C, 4, 2],
      [A, 3, 1],
      [B, 2, 1],
    ]);
    const avec = [attributsV2(2, A, duree(12)), attributsV2(3, D)];
    expect(valeur(synthese([lot(2)], { attributs: avec }).vieillissement).especesSansDuree).toEqual(
      [],
    );
  });
});

describe('à compléter', () => {
  it('porte sur les lots disponibles seulement', () => {
    const attributs = [attributsV2(2, A, seuil(1)), attributsV2(3, B), attributsV2(4, C, duree(2))];
    const s = synthese([lot(2), lot(3), lot(4), lot(5), lot(6, { espece: B, masseTrieeG: null })], {
      attributs,
      tests: [
        comptage(2, 2, 5),
        germination(3, 2, 0.5, jour(2025, 6, 15)),
        germination(4, 3, 0.5, jour(2025, 6, 14)),
        germination(5, 4, 0.5, null),
      ],
    });
    const carte = valeur(s.aCompleter);
    expect(carte).toMatchObject({
      disponibles: 4,
      comptes: 1,
      testes: 3,
      especesEnStock: 2,
      especesRenseignees: 1,
    });
    expect(carte.jamaisComptes).toEqual({
      filtre: { statut: 'Disponible', critere: { type: 'jamais_compte' } },
      nombre: 3,
    });
    expect(carte.jamaisTestes.nombre).toBe(1);
    // 12 mois pile reste récent ; le test sans date est à part.
    expect(carte.testsAnciens.nombre).toBe(1);
    expect(carte.testsSansDate.nombre).toBe(1);
  });
});

describe('cartes isolées (D-15)', () => {
  it('un attribut qui lève n’emporte que la carte qui le lit', () => {
    // L'espèce piégée n'a aucun lot : seule la carte du seuil lit ses attributs.
    const piege = attributsV2(3, B);
    Object.defineProperty(piege, 'seuilMinimal', {
      get: () => {
        throw new Error('lecture impossible');
      },
    });
    const journal = vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = synthese([lot(2)], { attributs: [attributsV2(2, A), piege] });
    expect(s.sousSeuil.ok).toBe(false);
    expect([s.stock.ok, s.vieillissement.ok, s.aCompleter.ok]).toEqual([true, true, true]);
    expect(journal).toHaveBeenCalledWith('[synthese]', expect.any(Error));
    expect(visuelsDe(s).map((v) => v.nom)).toContain('jamais_compte');
    journal.mockRestore();
  });
});
