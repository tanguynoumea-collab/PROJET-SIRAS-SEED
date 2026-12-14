import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { octetsMiniV2 } from '../../../tests/fixtures/baseV2';
import { tableV2 } from '../modele/colonnesV2';
import { annulerPatchs } from './cellules';
import { completerCellulesV2 } from './ecritureV2';
import { lireSchemasTables, type SchemaTableGenerique } from './schema';
import { lireTexte, ouvrirClasseur } from './zip';

let xml = '';
let schema: SchemaTableGenerique;

beforeAll(async () => {
  const zip = await ouvrirClasseur(octetsMiniV2());
  schema = lireSchemasTables(zip).find((s) => s.nom === 'TabStock')!;
  xml = lireTexte(zip, schema.cheminFeuille);
}, 60_000);

describe('propriétés de completerCellulesV2', () => {
  it('ne change que les cellules visées, et reste réversible', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10_000_000 }).map((n) => n / 100),
        fc.integer({ min: 42370, max: 47000 }),
        fc.constantFrom(10, 11),
        (masse, serie, ligne) => {
          const r = completerCellulesV2(xml, schema, tableV2('TabStock'), ligne, {
            'Masse triée (g)': { type: 'nombre', valeur: masse },
            'Date de tri': { type: 'date', serie },
          });
          expect(annulerPatchs(r.xml, r.patchs)).toBe(xml);
          expect(r.patchs.every((p) => new RegExp(`^[A-Z]+${ligne}$`).test(p.cellule))).toBe(true);
        },
      ),
      { numRuns: 50 },
    );
  }, 120_000);
});
