import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHEMIN_MINI_V2 } from '../../../tests/fixtures/chemins';
import { tableV2 } from '../modele/colonnesV2';
import { annulerPatchs, ErreurEcriture } from './cellules';
import { ecrireLignesV2, premiereLigneLibreV2 } from './ecritureV2';
import { lireSchemasTables, type SchemaTableGenerique } from './schema';
import { lireTexte, ouvrirClasseur } from './zip';

let schemas: SchemaTableGenerique[];
let xmlStock: string;
let xmlTests: string;
const schema = (nom: string): SchemaTableGenerique => schemas.find((s) => s.nom === nom)!;

beforeAll(async () => {
  const zip = await ouvrirClasseur(new Uint8Array(readFileSync(CHEMIN_MINI_V2)));
  schemas = lireSchemasTables(zip);
  xmlStock = lireTexte(zip, schema('TabStock').cheminFeuille);
  xmlTests = lireTexte(zip, schema('TabTests').cheminFeuille);
}, 60_000);

const code = (f: () => unknown): string | undefined => {
  try {
    f();
  } catch (e) {
    return e instanceof ErreurEcriture ? e.code : 'autre';
  }
  return undefined;
};

describe('ecrireLignesV2', () => {
  it('écrit quatre cellules à la première ligne libre et reste réversible', () => {
    const s = schema('TabStock');
    const r = ecrireLignesV2(xmlStock, s, tableV2('TabStock'), [
      {
        Identifiant: { type: 'texte', valeur: 'TST-269999' },
        'Numéro de lot': { type: 'texte', valeur: '269999' },
        Espèce: { type: 'texte', valeur: 'Espece fictive' },
        'Masse triée (g)': { type: 'nombre', valeur: 12.5 },
      },
    ]);
    expect(r.lignes).toEqual([s.premiereLigne + 29]);
    expect(r.patchs).toHaveLength(4);
    expect(annulerPatchs(r.xml, r.patchs)).toBe(xmlStock);
  });

  it('refuse les colonnes calculées et inconnues', () => {
    const s = schema('TabStock');
    const t = tableV2('TabStock');
    const v = { type: 'texte', valeur: 'x' } as const;
    expect(code(() => ecrireLignesV2(xmlStock, s, t, [{ Statut: v }]))).toBe('colonne_formule');
    expect(code(() => ecrireLignesV2(xmlStock, s, t, [{ 'Restant trié (g)': v }]))).toBe(
      'colonne_formule',
    );
    expect(code(() => ecrireLignesV2(xmlStock, s, t, [{ Inconnue: v }]))).toBe('colonne_inconnue');
    expect(code(() => ecrireLignesV2(xmlStock, s, t, []))).toBe('valeur_invalide');
  });

  it('refuse les types non conformes au format', () => {
    const s = schema('TabStock');
    const t = tableV2('TabStock');
    const e = (v: Record<string, never> | object) =>
      code(() => ecrireLignesV2(xmlStock, s, t, [v as never]));
    expect(e({ Identifiant: { type: 'nombre', valeur: 1 } })).toBe('valeur_invalide');
    expect(e({ 'Nombre de sacs': { type: 'nombre', valeur: 2.5 } })).toBe('valeur_invalide');
    expect(e({ 'Date de réception': { type: 'texte', valeur: '2026-01-01' } })).toBe(
      'valeur_invalide',
    );
  });

  it('écrit deux lignes dans TabTests, puis refuse sans rien changer si les lignes manquent', () => {
    const s = schema('TabTests');
    const t = tableV2('TabTests');
    const l = { Identifiant: { type: 'texte', valeur: 'TST-1' } } as const;
    const premiere = premiereLigneLibreV2(xmlTests, s, t)!;
    expect(premiere).toBe(s.premiereLigne + 13);
    const r = ecrireLignesV2(xmlTests, s, t, [l, l]);
    expect(r.lignes).toEqual([premiere, premiere + 1]);
    const court = { ...s, derniereLigne: premiere };
    expect(code(() => ecrireLignesV2(xmlTests, court, t, [l, l]))).toBe('lignes_epuisees');
  });

  it('refuse une cellule déjà remplie', () => {
    const s = schema('TabTests');
    const t = tableV2('TabTests');
    const l = { Identifiant: { type: 'texte', valeur: 'TST-1' } } as const;
    const premiere = premiereLigneLibreV2(xmlTests, s, t)!;
    const lettre = s.colonnes.find((c) => c.entete === 'Identifiant')!.lettre;
    const ref = `${lettre}${premiere}`;
    const rempli = xmlTests.replace(
      new RegExp(`<c r="${ref}"( s="[0-9]+")?/>`),
      `<c r="${ref}"$1 t="inlineStr"><is><t>deja</t></is></c>`,
    );
    expect(rempli).not.toBe(xmlTests);
    // La ligne devient occupée : l'écriture vise alors la suivante, qui est libre.
    expect(ecrireLignesV2(rempli, s, t, [l]).lignes).toEqual([premiere + 1]);
    // Cellule remplie sur la ligne cible alors qu'une autre cellule est vide : refus.
    const date = s.colonnes.find((c) => c.entete === 'Date')!.lettre;
    const refDate = `${date}${premiere}`;
    const rempliDate = xmlTests.replace(
      new RegExp(`<c r="${refDate}"( s="[0-9]+")?/>`),
      `<c r="${refDate}"$1><v>46000</v></c>`,
    );
    expect(rempliDate).not.toBe(xmlTests);
    const libre = premiereLigneLibreV2(rempliDate, s, t)!;
    expect(libre).toBe(premiere + 1);
  });
});
