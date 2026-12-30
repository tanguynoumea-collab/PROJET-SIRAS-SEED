// Propriétés de `remplacerCellules`, sur la chaîne de la petite feuille « Espèces » : jamais de zip.
import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { avecEspeces } from '../../../tests/fixtures/attributsV2';
import { octetsMiniV2 } from '../../../tests/fixtures/baseV2';
import type { ValeurCellule } from '../modele/types';
import { annulerPatchs, localiserCellule, nettoyerTexte } from './cellules';
import { remplacerCellules } from './modifierEspece';
import { lireSchemasTables } from './schema';
import { lireTexte, ouvrirClasseur } from './zip';

let xml = '';
/** Références des cellules de texte et de nombre de la première ligne. */
let refs: { texte: string; vide: string; nombre: string };

beforeAll(async () => {
  const octets = await avecEspeces(octetsMiniV2(), [
    {
      code: 'EXM',
      espece: 'Exemplum montanum',
      attributs: { famille: 'Exemplaceae', seuilMinimal: 10 },
    },
    { code: 'SIL', espece: 'Silva specimen' },
  ]);
  const zip = await ouvrirClasseur(octets);
  const schema = lireSchemasTables(zip).find((s) => s.nom === 'TabEspeces')!;
  xml = lireTexte(zip, schema.cheminFeuille);
  const ref = (entete: string) => `${schema.colonnes.find((c) => c.entete === entete)!.lettre}2`;
  refs = { texte: ref('Famille'), vide: ref('Port'), nombre: ref('Seuil minimal (g)') };
}, 60_000);

/** La feuille sans les trois cellules visées : ce qui reste ne doit pas bouger. */
const reste = (x: string): string =>
  Object.values(refs).reduce((s, ref) => s.replace(localiserCellule(s, ref).element, ''), x);

const textes = fc
  .string({ unit: 'binary', minLength: 1, maxLength: 200 })
  .filter((s) => nettoyerTexte(s).trim() !== '');
const nombres = fc.integer({ min: 1, max: 1_000_000_000 }).map((n) => n / 100);

describe('propriétés de remplacerCellules', () => {
  it('ne change que les cellules visées, reste réversible, vidage compris', () => {
    fc.assert(
      fc.property(textes, textes, nombres, (a, b, n) => {
        const valeurs = new Map<string, ValeurCellule>([
          [refs.texte, { type: 'texte', valeur: a }],
          [refs.vide, { type: 'texte', valeur: b }],
          [refs.nombre, { type: 'nombre', valeur: n }],
        ]);
        const ecrit = remplacerCellules(xml, valeurs);
        expect(annulerPatchs(ecrit.xml, ecrit.patchs)).toBe(xml);
        expect(ecrit.patchs.map((p) => p.cellule)).toEqual([...valeurs.keys()]);
        expect(reste(ecrit.xml)).toBe(reste(xml));

        const vide = remplacerCellules(
          ecrit.xml,
          new Map(Object.values(refs).map((ref) => [ref, null])),
        );
        expect(annulerPatchs(vide.xml, vide.patchs)).toBe(ecrit.xml);
        expect(reste(vide.xml)).toBe(reste(xml));
        for (const p of vide.patchs) expect(p.apres).toMatch(/^<c r="[A-Z]+2" s="[0-9]+"\/>$/);
      }),
      { numRuns: 100 },
    );
  });

  it('vider une cellule remplie puis annuler le patch redonne l’origine', () => {
    const r = remplacerCellules(xml, new Map([[refs.texte, null]]));
    expect(r.xml).not.toBe(xml);
    expect(annulerPatchs(r.xml, r.patchs)).toBe(xml);
  });

  it('contrôle toutes les cellules avant d’en remplacer une', () => {
    const valeurs = new Map([
      [refs.texte, null],
      ['ZZ999', null],
    ]);
    expect(() => remplacerCellules(xml, valeurs)).toThrow(/ZZ999/);
  });
});
