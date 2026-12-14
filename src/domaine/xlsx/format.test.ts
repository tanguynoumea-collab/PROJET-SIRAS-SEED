import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI, CHEMIN_MINI_V2 } from '../../../tests/fixtures/chemins';
import { detecterFormat } from './format';
import { lireTexte, ouvrirClasseur, regenererClasseur } from './zip';

const octets = (chemin: string) => new Uint8Array(readFileSync(chemin));

describe('detecterFormat', () => {
  it('reconnaît la fixture v2', async () => {
    expect(detecterFormat(await ouvrirClasseur(octets(CHEMIN_MINI_V2)))).toBe('v2');
  }, 60_000);

  it('reconnaît le mini-classeur v1', async () => {
    expect(detecterFormat(await ouvrirClasseur(octets(CHEMIN_MINI)))).toBe('v1');
  }, 60_000);

  it("rend 'inconnu' pour un SIRAS_FORMAT qui n'est pas 2", async () => {
    const zip = await ouvrirClasseur(octets(CHEMIN_MINI_V2));
    const xml = lireTexte(zip, 'xl/workbook.xml');
    expect(xml).toContain('SIRAS_FORMAT');
    const modifie = xml.replace(
      /(<definedName\b[^>]*name="SIRAS_FORMAT"[^>]*>)[^<]*(<\/definedName>)/,
      '$1"3"$2',
    );
    expect(modifie).not.toBe(xml);
    const nouveau = await regenererClasseur(zip, new Map([['xl/workbook.xml', modifie]]));
    expect(detecterFormat(await ouvrirClasseur(nouveau))).toBe('inconnu');
  }, 60_000);
});
