import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHEMIN_MINI, CHEMIN_MINI_V2 } from '../../../tests/fixtures/chemins';
import { ErreurEcriture } from './cellules';
import { ajouterLignes } from './ajouterLignes';
import { MESSAGE_FORMAT_ANCIEN } from './erreurs';
import { comparerParties } from './integrite';
import { lireSchemasTables } from './schema';
import { lireTables } from './tables';
import { lireTexte, ouvrirClasseur, regenererClasseur } from './zip';

let v2: Uint8Array;
const octets = (c: string): Uint8Array => new Uint8Array(readFileSync(c));

beforeAll(() => {
  v2 = octets(CHEMIN_MINI_V2);
});

const stock = {
  Identifiant: { type: 'texte', valeur: 'TST-269999' },
  'Numéro de lot': { type: 'texte', valeur: '269999' },
  'Masse triée (g)': { type: 'nombre', valeur: 12.5 },
  'Date de réception': { type: 'date', serie: 46000 },
  Remarques: { type: 'texte', valeur: 'ligne 1\r\nligne 2' },
} as const;
const test = (n: number) =>
  ({
    Identifiant: { type: 'texte', valeur: 'TST-269999' },
    Date: { type: 'date', serie: 46001 + n },
    Type: { type: 'texte', valeur: 'comptage' },
    'Graines par gramme': { type: 'nombre', valeur: 100.25 + n },
  }) as const;

describe('ajouterLignes', () => {
  it('écrit un lot et deux tests en une opération, seules les deux feuilles changent', async () => {
    const r = await ajouterLignes(v2, [
      { table: 'TabStock', valeurs: stock },
      { table: 'TabTests', valeurs: test(0) },
      { table: 'TabTests', valeurs: test(1) },
    ]);
    const avant = await ouvrirClasseur(v2);
    const apres = await ouvrirClasseur(r.bytes);
    const diff = comparerParties(avant, apres);
    expect([...diff.modifiees].sort()).toEqual([...r.cheminsFeuilles].sort());
    expect(r.cheminsFeuilles).toHaveLength(2);
    expect(diff.ajoutees).toEqual([]);
    expect(diff.manquantes).toEqual([]);
    expect(r.lignes.TabTests).toHaveLength(2);
    expect(r.lignes.TabTests[1]).toBe((r.lignes.TabTests[0] as number) + 1);
    expect(r.lignes.TabMouvements).toEqual([]);
    const { tables } = await lireTables(r.bytes, { tables: ['TabStock'], saisieSeulement: true });
    const ligne = tables.get('TabStock')!.lignes.find((l) => l.ligne === r.lignes.TabStock[0]);
    expect(ligne!.valeurs['Identifiant']).toBe('TST-269999');
  }, 60_000);

  it("rejette 'lignes_epuisees' sans rien écrire quand une table n'a plus de lignes", async () => {
    const zip = await ouvrirClasseur(v2);
    const tests = lireSchemasTables(zip).find((s) => s.nom === 'TabTests')!;
    const xmlTable = lireTexte(zip, tests.cheminTable);
    const reduit = xmlTable.replace(
      /(<table\s[^>]*?ref=")([A-Z]+)([0-9]+):([A-Z]+)([0-9]+)(")/,
      (_m, a: string, c1: string, l1: string, c2: string, _l2: string, f: string) =>
        `${a}${c1}${l1}:${c2}${tests.premiereLigne + 12}${f}`,
    );
    expect(reduit).not.toBe(xmlTable);
    const octetsReduits = await regenererClasseur(zip, new Map([[tests.cheminTable, reduit]]));
    await expect(
      ajouterLignes(octetsReduits, [
        { table: 'TabStock', valeurs: stock },
        { table: 'TabTests', valeurs: test(0) },
      ]),
    ).rejects.toMatchObject({ code: 'lignes_epuisees' });
  }, 60_000);

  it('rejette un classeur v1', async () => {
    const e = await ajouterLignes(octets(CHEMIN_MINI), [
      { table: 'TabStock', valeurs: stock },
    ]).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ErreurEcriture);
    expect((e as ErreurEcriture).code).toBe('desaccord_colonnes');
    expect((e as ErreurEcriture).message).toBe(MESSAGE_FORMAT_ANCIEN);
  }, 60_000);

  it("rejette 'relecture' quand une cellule est corrompue après l'écriture", async () => {
    await expect(
      ajouterLignes(v2, [{ table: 'TabStock', valeurs: stock }], {
        apresEcriture: (_c, xml) => xml.replace('<v>12.5</v>', '<v>13.5</v>'),
      }),
    ).rejects.toMatchObject({ code: 'relecture' });
  }, 60_000);
});
