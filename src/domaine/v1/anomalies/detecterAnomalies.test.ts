import { describe, expect, it } from 'vitest';
import type { Classeur, Lot } from '../../modele/types';
import { dateUtcVersSerie } from '../../dates/serie';
import { detecterAnomalies, type CategorieAnomalie } from './detecterAnomalies';

const serie = (a: number, m: number, j: number) =>
  dateUtcVersSerie(new Date(Date.UTC(a, m - 1, j)));

let ligneSuivante = 2;
const lot = (p: Partial<Lot>): Lot => ({
  ligne: ligneSuivante++,
  numeroLot: '250101',
  espece: 'Acacia spirorbis',
  dateReception: serie(2025, 1, 2),
  lieuCollecte: null,
  client: null,
  collecteur: null,
  masseBruteG: 10,
  masseTrieeG: 5,
  dateComptage: null,
  grainesParGramme: null,
  dateGermination: null,
  tauxGermination: null,
  remarques: null,
  ...p,
});

const classeur = (lots: Lot[]): Classeur =>
  ({
    listes: {
      especes: [{ nomLatin: 'Acacia spirorbis', code: 'ACA' }],
      sites: [],
      clients: [],
      collecteurs: [],
      lieuxStockage: [],
      destinations: [],
    },
    lots,
    sorties: [],
    schemas: {} as Classeur['schemas'],
    premiereLigneLibre: { stock: null, sorties: null },
  }) as Classeur;

const categories = (lots: Lot[]): CategorieAnomalie[] =>
  detecterAnomalies(classeur(lots)).map((a) => a.categorie);

function geler<T>(o: T): T {
  if (o && typeof o === 'object') {
    for (const v of Object.values(o)) geler(v);
    Object.freeze(o);
  }
  return o;
}

describe('detecterAnomalies', () => {
  it('signale les doublons ligne par ligne en citant l’autre ligne', () => {
    const a = lot({ numeroLot: '250101', ligne: 10 });
    const b = lot({ numeroLot: '250101', ligne: 20 });
    const r = detecterAnomalies(classeur([a, b])).filter((x) => x.categorie === 'doublon');
    expect(r.map((x) => x.ligneExcel)).toEqual([10, 20]);
    expect(r[0]?.detail).toContain('20');
    expect(r[1]?.detail).toContain('10');
  });

  it('signale les numéros hors format', () => {
    for (const n of ['2653', '26 53 01', '2742']) {
      expect(categories([lot({ numeroLot: n })])).toContain('numero_hors_format');
    }
  });

  it('gère l’année ISO, civile et incohérente', () => {
    expect(categories([lot({ numeroLot: '205301', dateReception: serie(2020, 12, 31) })])).toEqual(
      [],
    );
    expect(categories([lot({ numeroLot: '250101', dateReception: serie(2024, 12, 30) })])).toEqual(
      [],
    );
    expect(categories([lot({ numeroLot: '240101', dateReception: serie(2024, 12, 30) })])).toEqual([
      'annee_formule_civile',
    ]);
    expect(categories([lot({ numeroLot: '230101', dateReception: serie(2025, 6, 1) })])).toEqual([
      'annee_incoherente',
    ]);
    expect(categories([lot({ numeroLot: '230101', dateReception: null })])).toEqual([]);
  });

  it('signale les espèces hors liste ou vides, tolère casse et espaces de bord', () => {
    expect(categories([lot({ espece: 'Inconnue sp.' })])).toEqual(['espece_hors_liste']);
    expect(categories([lot({ espece: ' acacia SPIRORBIS ' })])).toEqual([]);
    expect(categories([lot({ espece: null })])).toEqual(['espece_vide']);
  });

  it('classe les masses triées à 0 selon D-17', () => {
    const d = (remarques: string | null) =>
      detecterAnomalies(classeur([lot({ masseTrieeG: 0, remarques })])).filter(
        (x) => x.categorie === 'masse_triee_zero',
      )[0]?.detail;
    expect(d("Masse triée d'origine (fiche de réception) : 207.41 g")).toBe(
      "stock inconnu (masse d'origine 207.41 g)",
    );
    expect(d('Eliminé - périmé')).toBe('épuisé (éliminé)');
    expect(d(null)).toBe('stock inconnu (aucune remarque)');
    expect(categories([lot({ masseTrieeG: null })])).toEqual(['masse_triee_vide']);
  });

  it('compte à part la double mention', () => {
    const r = detecterAnomalies(
      classeur([
        lot({
          masseTrieeG: 0,
          remarques: "Entièrement semé ; Masse triée d'origine (fiche de réception) : 29.47 g",
        }),
      ]),
    );
    const dm = r.find((x) => x.categorie === 'double_mention');
    expect(dm?.detail).toBe("épuisé (entièrement semé) l'emporte sur la masse d'origine 29.47 g");
    expect(r.find((x) => x.categorie === 'masse_triee_zero')?.detail).toBe(
      'épuisé (entièrement semé)',
    );
  });

  it('signale les clients combinés', () => {
    for (const c of [
      'Alpha/Beta',
      'Beta/Gamma',
      'Delta/Alpha',
      'A / B',
      'A+B',
      'A, B',
      'A et B',
      'A & B',
    ]) {
      expect(categories([lot({ client: c })])).toEqual(['clients_combines']);
    }
    expect(categories([lot({ client: 'Pépinière du Sud' })])).toEqual([]);
  });

  it('signale la variante de casse d’un client à part', () => {
    const lots = [
      lot({ client: 'Routine', numeroLot: '250102' }),
      lot({ client: 'Routine', numeroLot: '250103' }),
      lot({ client: 'routine', numeroLot: '250104' }),
    ];
    const r = detecterAnomalies(classeur(lots));
    expect(r.map((x) => x.categorie)).toEqual(['client_casse']);
    expect(r[0]?.valeurEnCause).toBe('routine');
  });

  it('ne modifie jamais le classeur', () => {
    const c = geler(classeur([lot({ masseTrieeG: 0, remarques: 'Eliminé', client: 'A / B' })]));
    expect(() => detecterAnomalies(c)).not.toThrow();
  });
});
