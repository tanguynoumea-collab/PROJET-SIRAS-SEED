// Parité TS / Excel (D-08) : les valeurs calculées en TypeScript égalent le cache écrit par Excel
// dans la fixture, et les attendus de la table de vérité. Zéro écart exigé.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { cleIdentifiant, indexerParIdentifiant } from '../../src/domaine/stock/identifiant';
import {
  calculerRestantV2,
  calculerStatutV2,
  dernierTest,
  grainesDisponibles,
  type MouvementPourStock,
  type TestPourDernier,
} from '../../src/domaine/stock/statut';
import verite from '../../src/domaine/stock/verite.json';
import { lireTables, type TableLue, type ValeurLue } from '../../src/domaine/xlsx/tables';

const fixture = resolve(__dirname, '..', 'fixtures', 'v2', 'mini-v2.xlsx');

interface TestLu extends TestPourDernier {
  gpg: number | null;
  taux: number | null;
}

let stock: TableLue;
let mouvements: TableLue;
let tests: TableLue;

beforeAll(async () => {
  const { tables, erreurs } = await lireTables(new Uint8Array(readFileSync(fixture)), {
    tables: ['TabStock', 'TabMouvements', 'TabTests'],
    garderVides: true,
  });
  expect(erreurs).toEqual([]);
  stock = tables.get('TabStock')!;
  mouvements = tables.get('TabMouvements')!;
  tests = tables.get('TabTests')!;
}, 60_000);

const texte = (v: ValeurLue | undefined): string | null => (typeof v === 'string' ? v : null);
const nombre = (v: ValeurLue | undefined): number | null => (typeof v === 'number' ? v : null);
/** Cache Excel d'une formule qui rend "" : lu comme absent. */
const cache = (v: ValeurLue | undefined): ValeurLue => (v === undefined || v === '' ? null : v);

const COLONNES_CALCULEES = [
  'Restant trié (g)',
  'Statut',
  'Dernier comptage',
  'Graines par gramme',
  'Dernier test de germination',
  'Taux de germination',
  'Graines disponibles',
] as const;

describe('parité TS / cache Excel sur la fixture v2', () => {
  it('29 lots, 16 mouvements, 13 tests', () => {
    const lots = stock.lignes.filter((l) => l.valeurs['Identifiant'] !== null);
    expect(lots).toHaveLength(29);
    expect(mouvements.lignes.filter((l) => l.valeurs['Identifiant'] !== null)).toHaveLength(
      verite.mouvements.length,
    );
    expect(tests.lignes.filter((l) => l.valeurs['Identifiant'] !== null)).toHaveLength(
      verite.tests.length,
    );
  });

  it('restant, statut, derniers tests et graines disponibles : zéro écart', () => {
    const mouvs = indexerParIdentifiant<MouvementPourStock>(
      mouvements.lignes.map((l) => ({
        identifiant: texte(l.valeurs['Identifiant']),
        porteSur: texte(l.valeurs['Porte sur']),
        masseG: nombre(l.valeurs['Masse (g)']),
      })),
    );
    const testsParLot = indexerParIdentifiant<TestLu>(
      tests.lignes.map((l) => ({
        identifiant: texte(l.valeurs['Identifiant']),
        date: nombre(l.valeurs['Date']),
        type: texte(l.valeurs['Type']),
        valeur: null,
        gpg: nombre(l.valeurs['Graines par gramme']),
        taux: nombre(l.valeurs['Taux de germination']),
      })),
    );
    const ecarts: string[] = [];
    const comparer = (lot: string, colonne: string, ts: ValeurLue, excel: ValeurLue): void => {
      if (ts !== excel) {
        const brut =
          typeof ts === 'number' && typeof excel === 'number' ? ` (écart ${ts - excel})` : '';
        ecarts.push(`${lot} | ${colonne} | TS ${String(ts)} | Excel ${String(excel)}${brut}`);
      }
    };

    for (const ligne of stock.lignes) {
      const id = texte(ligne.valeurs['Identifiant']);
      if (id === null) continue;
      const cle = cleIdentifiant(id);
      const brute = nombre(ligne.valeurs['Masse brute (g)']);
      const triee = nombre(ligne.valeurs['Masse triée (g)']);
      const lots = mouvs.get(cle) ?? [];
      const brutsTests = testsParLot.get(cle) ?? [];
      const restant = calculerRestantV2(triee, lots);
      const statut = calculerStatutV2({
        masseBruteG: brute,
        masseTrieeG: triee,
        cloture: texte(ligne.valeurs['Clôture']),
        clotureAnnulee: cache(ligne.valeurs['Clôture annulée']) as number | string | null,
        restantG: restant,
      });
      const comptage = dernierTest(
        brutsTests.map((t) => ({ ...t, valeur: t.gpg })),
        'comptage',
      );
      const germination = dernierTest(
        brutsTests.map((t) => ({ ...t, valeur: t.taux })),
        'germination',
      );
      const gpg = comptage === null ? null : comptage.valeur;
      const attendu: Record<(typeof COLONNES_CALCULEES)[number], ValeurLue> = {
        'Restant trié (g)': restant,
        Statut: statut,
        'Dernier comptage': comptage?.date ?? null,
        'Graines par gramme': gpg,
        'Dernier test de germination': germination?.date ?? null,
        'Taux de germination': germination === null ? null : germination.valeur,
        'Graines disponibles': grainesDisponibles(restant, gpg),
      };
      for (const colonne of COLONNES_CALCULEES) {
        comparer(id, colonne, attendu[colonne], cache(ligne.valeurs[colonne]));
      }
    }
    expect(ecarts).toEqual([]);
  });

  it('les 26 lots de la table de vérité égalent leur attendu (cache Excel)', () => {
    const parId = new Map(
      stock.lignes.map((l) => [cleIdentifiant(texte(l.valeurs['Identifiant']) ?? ''), l] as const),
    );
    const ecarts: string[] = [];
    for (const lot of verite.lots) {
      const ligne = parId.get(cleIdentifiant(lot.identifiant));
      expect(ligne, `lot ${lot.identifiant} absent de la fixture`).toBeDefined();
      const a = lot.attendu;
      const paires: [string, ValeurLue, ValeurLue][] = [
        ['Restant trié (g)', a.restantG, cache(ligne!.valeurs['Restant trié (g)'])],
        ['Statut', a.statut, cache(ligne!.valeurs['Statut'])],
        ['Dernier comptage', a.dernierComptage, cache(ligne!.valeurs['Dernier comptage'])],
        ['Graines par gramme', a.grainesParGramme, cache(ligne!.valeurs['Graines par gramme'])],
        [
          'Dernier test de germination',
          a.dernierTestGermination,
          cache(ligne!.valeurs['Dernier test de germination']),
        ],
        ['Taux de germination', a.tauxGermination, cache(ligne!.valeurs['Taux de germination'])],
        ['Graines disponibles', a.grainesDisponibles, cache(ligne!.valeurs['Graines disponibles'])],
      ];
      for (const [colonne, attenduValeur, excel] of paires) {
        if (attenduValeur !== excel) {
          ecarts.push(
            `${lot.identifiant} (${lot.cas}) | ${colonne} | attendu ${String(attenduValeur)} | Excel ${String(excel)}`,
          );
        }
      }
    }
    expect(ecarts).toEqual([]);
  });

  it('lignes préformatées vides : aucune valeur calculée (LOT-06)', () => {
    const vides = stock.lignes.filter((l) => l.valeurs['Identifiant'] === null);
    expect(vides.length).toBeGreaterThan(4900);
    for (const ligne of vides) {
      for (const colonne of COLONNES_CALCULEES) {
        expect(cache(ligne.valeurs[colonne]), `ligne ${ligne.ligne} ${colonne}`).toBeNull();
      }
    }
  });
});
