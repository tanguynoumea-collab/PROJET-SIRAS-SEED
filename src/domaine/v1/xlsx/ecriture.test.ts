import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { SchemaTable } from '../../modele/types';
import { CHEMIN_MINI } from '../../../../tests/fixtures/chemins';
import {
  annulerPatchs,
  echapperTexteXml,
  ecrireLigne,
  ErreurEcriture,
  formaterNombre,
} from './ecriture';
import { lireSchemas } from '../../xlsx/schema';
import { lireTexte, ouvrirClasseur } from '../../xlsx/zip';

let xmlStock = '';
let xmlSorties = '';
let schemaStock: SchemaTable;
let schemaSorties: SchemaTable;

beforeAll(async () => {
  const zip = await ouvrirClasseur(new Uint8Array(readFileSync(CHEMIN_MINI)));
  const s = lireSchemas(zip);
  schemaStock = s.stock;
  schemaSorties = s.sorties;
  xmlStock = lireTexte(zip, s.stock.cheminFeuille);
  xmlSorties = lireTexte(zip, s.sorties.cheminFeuille);
});

function codeErreur(f: () => unknown): string {
  try {
    f();
  } catch (e) {
    if (e instanceof ErreurEcriture) return e.code;
    throw e;
  }
  return 'aucune';
}

describe('ecrireLigne sur le mini-classeur', () => {
  it('écrit dans la première ligne libre, cellules de saisie seulement', () => {
    const r = ecrireLigne(xmlStock, schemaStock, {
      'Numéro de lot': { type: 'texte', valeur: '265304' },
      'Masse triée (g)': { type: 'nombre', valeur: 1000 },
    });
    expect(r.ligne).toBe(12);
    expect(r.patchs.map((p) => p.cellule)).toEqual(['B12', 'J12']);
    expect(r.xml).toContain('<c r="B12" s="5" t="inlineStr"><is><t>265304</t></is></c>');
    expect(r.xml).toContain('<c r="J12" s="3"><v>1000</v></c>');
  });

  it('écrit une date en numéro de série', () => {
    const r = ecrireLigne(xmlStock, schemaStock, {
      'Numéro de lot': { type: 'texte', valeur: '265304' },
      'Date de réception': { type: 'date', serie: 46360 },
    });
    expect(r.xml).toContain('<c r="E12" s="2"><v>46360</v></c>');
  });

  it('ne bouche pas un trou : une ligne vidée au milieu ne change pas la cible', () => {
    const vide = xmlStock.replace(/<c r="B9" s="5" t="s"><v>[0-9]+<\/v><\/c>/, '<c r="B9" s="5"/>');
    expect(vide).not.toBe(xmlStock);
    // Les autres colonnes de saisie de la ligne 9 sont encore remplies : la cible reste 12.
    const r = ecrireLigne(vide, schemaStock, { 'Numéro de lot': { type: 'texte', valeur: 'X1' } });
    expect(r.ligne).toBe(12);
  });

  it('la cible reste 12 même si toute la saisie de la ligne 9 est vidée', () => {
    const ligne9 = /<row r="9"[\s\S]*?<\/row>/.exec(xmlStock)?.[0] ?? '';
    const videe = ligne9
      .replace(/(<c r="[B-JL-P]9"(?: s="[0-9]+")?)(?: t="s")?><v>[^<]*<\/v><\/c>/g, '$1/>')
      .replace(/(<c r="[B-JL-P]9"(?: s="[0-9]+")?)(?: t="s")?><v><\/v><\/c>/g, '$1/>');
    const xml = xmlStock.replace(ligne9, videe);
    const r = ecrireLigne(xml, schemaStock, { 'Numéro de lot': { type: 'texte', valeur: 'X1' } });
    expect(r.ligne).toBe(12);
  });

  it('écrit dans TabSorties à la ligne 6', () => {
    const r = ecrireLigne(xmlSorties, schemaSorties, {
      'Numéro de lot': { type: 'texte', valeur: '265304' },
      'Poids fourni (g)': { type: 'nombre', valeur: 12.5 },
    });
    expect(r.ligne).toBe(6);
    expect(r.patchs.map((p) => p.cellule)).toEqual(['A6', 'C6']);
  });

  it('refuse une colonne à formule, non saisissable ou inconnue', () => {
    expect(
      codeErreur(() =>
        ecrireLigne(xmlStock, schemaStock, { 'Code espèce': { type: 'texte', valeur: 'X' } }),
      ),
    ).toBe('colonne_formule');
    expect(
      codeErreur(() =>
        ecrireLigne(xmlSorties, schemaSorties, { Colonne1: { type: 'texte', valeur: 'X' } }),
      ),
    ).toBe('colonne_non_saisissable');
    expect(
      codeErreur(() =>
        ecrireLigne(xmlStock, schemaStock, { Inconnue: { type: 'texte', valeur: 'X' } }),
      ),
    ).toBe('colonne_inconnue');
  });

  it('refuse un désaccord entre la table et la liste figée, sans rien écrire', () => {
    const faux: SchemaTable = {
      ...schemaStock,
      colonnes: schemaStock.colonnes.map((c) => (c.lettre === 'Q' ? { ...c, formule: false } : c)),
    };
    expect(
      codeErreur(() =>
        ecrireLigne(xmlStock, faux, { 'Numéro de lot': { type: 'texte', valeur: 'X' } }),
      ),
    ).toBe('desaccord_colonnes');
  });

  it('refuse une cellule non vide, absente ou en double', () => {
    const v = { Espèce: { type: 'texte', valeur: 'X' } } as const;
    const inlineVide = xmlStock.replace(
      '<c r="D12"/>',
      '<c r="D12" s="5" t="inlineStr"><is><t></t></is></c>',
    );
    expect(codeErreur(() => ecrireLigne(inlineVide, schemaStock, v))).toBe('cellule_non_vide');
    const vVide = xmlStock.replace('<c r="D12"/>', '<c r="D12" s="5"><v></v></c>');
    expect(codeErreur(() => ecrireLigne(vVide, schemaStock, v))).toBe('cellule_non_vide');
    const absente = xmlStock.replace('<c r="D12"/>', '');
    expect(codeErreur(() => ecrireLigne(absente, schemaStock, v))).toBe('cellule_introuvable');
    const double = xmlStock.replace('<c r="D12"/>', '<c r="D12"/><c r="D12"/>');
    expect(codeErreur(() => ecrireLigne(double, schemaStock, v))).toBe('occurrences_multiples');
  });

  it('exige un numéro de lot en texte', () => {
    expect(
      codeErreur(() =>
        ecrireLigne(xmlStock, schemaStock, { 'Numéro de lot': { type: 'nombre', valeur: 265304 } }),
      ),
    ).toBe('valeur_invalide');
  });

  it('signale l’épuisement des lignes préparées', () => {
    let xml = xmlStock;
    const valeurs = { 'Numéro de lot': { type: 'texte', valeur: 'L' } } as const;
    for (let i = 12; i <= 40; i++) xml = ecrireLigne(xml, schemaStock, valeurs).xml;
    try {
      ecrireLigne(xml, schemaStock, valeurs);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ErreurEcriture);
      expect((e as ErreurEcriture).code).toBe('lignes_epuisees');
      expect((e as ErreurEcriture).message).toBe(
        'Les lignes préparées du tableau TabStock sont épuisées : il faut préparer de nouvelles lignes.',
      );
    }
  });

  it('le patch inverse redonne la feuille d’origine', () => {
    const r = ecrireLigne(xmlStock, schemaStock, {
      'Numéro de lot': { type: 'texte', valeur: '265304' },
      'Masse triée (g)': { type: 'nombre', valeur: 1000 },
      Remarques: { type: 'texte', valeur: ' <b> & "c" ' },
    });
    expect(r.xml).not.toBe(xmlStock);
    expect(annulerPatchs(r.xml, r.patchs)).toBe(xmlStock);
  });

  it('ne touche ni la dimension, ni les tableaux, ni les formules', () => {
    const r = ecrireLigne(xmlStock, schemaStock, {
      'Numéro de lot': { type: 'texte', valeur: '265304' },
    });
    expect(r.xml.length - xmlStock.length).toBe(
      r.patchs[0]!.apres.length - r.patchs[0]!.avant.length,
    );
    expect(r.xml).toContain('<c r="K12"');
  });
});

describe('échappement et nombres', () => {
  it('échappe les caractères XML', () => {
    expect(echapperTexteXml('a<b&"c\'')).toBe('a&lt;b&amp;&quot;c&apos;');
  });

  it('retire les caractères interdits en XML 1.0', () => {
    expect(echapperTexteXml('a\u0000b\u0001c￾d')).toBe('abcd');
  });

  it('protège la séquence littérale _x000a_', () => {
    expect(echapperTexteXml('_x000a_')).toBe('_x005F_x000a_');
  });

  it('pose xml:space="preserve" pour les espaces de bord', () => {
    const r = ecrireLigne(xmlStock, schemaStock, { Remarques: { type: 'texte', valeur: ' a ' } });
    expect(r.xml).toContain('<t xml:space="preserve"> a </t>');
  });

  it('formate les nombres sans exponentielle', () => {
    expect(formaterNombre(1250)).toBe('1250');
    expect(formaterNombre(177.11)).toBe('177.11');
    expect(codeErreur(() => formaterNombre(1e21))).toBe('valeur_invalide');
    expect(codeErreur(() => formaterNombre(NaN))).toBe('valeur_invalide');
    expect(codeErreur(() => formaterNombre(1e-7))).toBe('valeur_invalide');
  });
});
