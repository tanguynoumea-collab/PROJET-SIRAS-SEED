import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHEMIN_MINI_V2 } from '../../../tests/fixtures/chemins';
import { tableV2 } from '../modele/colonnesV2';
import { annulerPatchs, nettoyerTexte } from './cellules';
import { ecrireLignesV2 } from './ecritureV2';
import { lireSchemasTables, type SchemaTableGenerique } from './schema';
import { lireTexte, ouvrirClasseur } from './zip';

let xml = '';
let schema: SchemaTableGenerique;

beforeAll(async () => {
  const zip = await ouvrirClasseur(new Uint8Array(readFileSync(CHEMIN_MINI_V2)));
  schema = lireSchemasTables(zip).find((s) => s.nom === 'TabStock')!;
  xml = lireTexte(zip, schema.cheminFeuille);
}, 60_000);

describe('propriétés de ecrireLignesV2', () => {
  it('reste réversible pour des textes et des nombres aléatoires', () => {
    fc.assert(
      fc.property(
        fc.string({ unit: 'binary', maxLength: 60 }).filter((s) => nettoyerTexte(s).trim() !== ''),
        fc.double({ min: 0, max: 1e6, noNaN: true }).map((n) => Math.round(n * 1000) / 1000),
        (texte, masse) => {
          const r = ecrireLignesV2(xml, schema, tableV2('TabStock'), [
            {
              Remarques: { type: 'texte', valeur: texte },
              'Masse brute (g)': { type: 'nombre', valeur: masse },
            },
          ]);
          expect(annulerPatchs(r.xml, r.patchs)).toBe(xml);
        },
      ),
      // Chaque essai réécrit une feuille Stock de 14,5 Mo de XML (5 000 lignes préformatées) :
      // 60 essais gardent la propriété sans dépasser le délai quand toute la suite tourne en parallèle.
      { numRuns: 60 },
    );
  }, 120_000);
});
