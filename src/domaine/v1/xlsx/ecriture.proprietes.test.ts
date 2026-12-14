import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../../../tests/fixtures/chemins';
import type { SchemaTable } from '../../modele/types';
import { annulerPatchs, ecrireLigne, nettoyerTexte } from './ecriture';
import { lireSchemas } from '../../xlsx/schema';
import { lireTexte, ouvrirClasseur } from '../../xlsx/zip';

let xml = '';
let schema: SchemaTable;

beforeAll(async () => {
  const zip = await ouvrirClasseur(new Uint8Array(readFileSync(CHEMIN_MINI)));
  schema = lireSchemas(zip).stock;
  xml = lireTexte(zip, schema.cheminFeuille);
});

describe('propriétés de ecrireLigne', () => {
  it('garde le XML bien formé autour de la cellule et reste réversible', () => {
    fc.assert(
      fc.property(
        fc.string({ unit: 'binary', maxLength: 60 }).filter((s) => nettoyerTexte(s).trim() !== ''),
        (texte) => {
          const r = ecrireLigne(xml, schema, { Remarques: { type: 'texte', valeur: texte } });
          const occurrences = r.xml.split('<c r="P12"').length - 1;
          expect(occurrences).toBe(1);
          const patch = r.patchs[0]!;
          expect(patch.apres.endsWith('</t></is></c>')).toBe(true);
          // Aucun chevron ni esperluette brute dans le texte écrit.
          const interieur = /<t[^>]*>([\s\S]*)<\/t>/.exec(patch.apres)![1]!;
          expect(/[<>]/.test(interieur)).toBe(false);
          expect(/&(?!(amp|lt|gt|quot|apos|#13);)/.test(interieur)).toBe(false);
          // Aucun caractère interdit en XML 1.0.
          // eslint-disable-next-line no-control-regex
          expect(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/.test(interieur)).toBe(false);
          expect(annulerPatchs(r.xml, r.patchs)).toBe(xml);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('une chaîne uniquement faite de caractères interdits est refusée', () => {
    expect(() =>
      ecrireLigne(xml, schema, { Remarques: { type: 'texte', valeur: '\u0000\u0001' } }),
    ).toThrow();
  });
});
