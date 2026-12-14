import { beforeAll, describe, expect, it } from 'vitest';
import { octetsMiniV2 } from '../../../tests/fixtures/baseV2';
import { tableV2 } from '../modele/colonnesV2';
import { annulerPatchs } from './cellules';
import { completerCellulesV2 } from './ecritureV2';
import { lireSchemasTables, type SchemaTableGenerique } from './schema';
import { lireTexte, ouvrirClasseur } from './zip';

let xml = '';
let schema: SchemaTableGenerique;
const spec = tableV2('TabStock');
const nombre = (valeur: number) => ({ type: 'nombre', valeur }) as const;
const date = (serie: number) => ({ type: 'date', serie }) as const;
const texte = (valeur: string) => ({ type: 'texte', valeur }) as const;
const lettre = (entete: string): string =>
  schema.colonnes.find((c) => c.entete === entete)?.lettre as string;

beforeAll(async () => {
  const zip = await ouvrirClasseur(octetsMiniV2());
  schema = lireSchemasTables(zip).find((s) => s.nom === 'TabStock')!;
  xml = lireTexte(zip, schema.cheminFeuille);
}, 60_000);

const code = (f: () => unknown): string | undefined => {
  try {
    f();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return undefined;
};

describe('completerCellulesV2', () => {
  it('complète deux cellules vides de la ligne 10 et reste réversible', () => {
    const r = completerCellulesV2(xml, schema, spec, 10, {
      'Masse triée (g)': nombre(1850),
      'Date de tri': date(46370),
    });
    expect(r.patchs).toHaveLength(2);
    const refs = r.patchs.map((p) => p.cellule).sort();
    expect(refs).toEqual([`${lettre('Masse triée (g)')}10`, `${lettre('Date de tri')}10`].sort());
    for (const p of r.patchs) {
      const s = /^<c r="[A-Z]+10"(?: s="([0-9]+)")?/.exec(p.avant)?.[1];
      if (s !== undefined) expect(p.apres).toContain(` s="${s}"`);
    }
    expect(annulerPatchs(r.xml, r.patchs)).toBe(xml);
  });

  it('refuse une cellule non vide', () => {
    expect(
      code(() => completerCellulesV2(xml, schema, spec, 2, { 'Masse triée (g)': nombre(1) })),
    ).toBe('cellule_non_vide');
  });

  it('refuse les colonnes hors liste, calculées ou inconnues', () => {
    expect(code(() => completerCellulesV2(xml, schema, spec, 10, { Espèce: texte('x') }))).toBe(
      'colonne_non_completable',
    );
    expect(code(() => completerCellulesV2(xml, schema, spec, 10, { Statut: texte('x') }))).toBe(
      'colonne_formule',
    );
    expect(code(() => completerCellulesV2(xml, schema, spec, 10, { Inconnue: texte('x') }))).toBe(
      'colonne_inconnue',
    );
  });

  it('refuse les types invalides', () => {
    expect(
      code(() => completerCellulesV2(xml, schema, spec, 10, { 'Date de tri': texte('x') })),
    ).toBe('valeur_invalide');
    expect(
      code(() => completerCellulesV2(xml, schema, spec, 10, { 'Masse triée (g)': date(46000) })),
    ).toBe('valeur_invalide');
  });

  it('refuse une ligne hors tableau et des valeurs vides', () => {
    const v = { 'Masse triée (g)': nombre(1) };
    expect(code(() => completerCellulesV2(xml, schema, spec, 0, v))).toBe('ligne_introuvable');
    expect(code(() => completerCellulesV2(xml, schema, spec, schema.derniereLigne + 1, v))).toBe(
      'ligne_introuvable',
    );
    expect(code(() => completerCellulesV2(xml, schema, spec, 10, {}))).toBe('valeur_invalide');
  });

  it('refuse une table autre que le Stock', async () => {
    const zip = await ouvrirClasseur(octetsMiniV2());
    const mouv = lireSchemasTables(zip).find((s) => s.nom === 'TabMouvements')!;
    const xmlMouv = lireTexte(zip, mouv.cheminFeuille);
    expect(
      code(() =>
        completerCellulesV2(xmlMouv, mouv, tableV2('TabMouvements'), 10, { Date: date(1) }),
      ),
    ).toBe('colonne_non_completable');
  });
});
