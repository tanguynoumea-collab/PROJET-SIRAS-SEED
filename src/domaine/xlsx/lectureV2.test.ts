import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI, CHEMIN_MINI_V2 } from '../../../tests/fixtures/chemins';
import { lireSchemasTables } from './schema';
import { lireClasseurV2 } from './lectureV2';
import { MESSAGE_FORMAT_ANCIEN } from './erreurs';
import { lireTexte, ouvrirClasseur, regenererClasseur } from './zip';

const octets = (chemin: string) => new Uint8Array(readFileSync(chemin));

describe('lireClasseurV2', () => {
  it('lit la fixture v2 par nom d’en-tête', async () => {
    const c = await lireClasseurV2(octets(CHEMIN_MINI_V2));
    expect(c.lots).toHaveLength(29);
    expect(c.mouvements).toHaveLength(16);
    expect(c.tests).toHaveLength(13);
    expect(c.listes.especes).toHaveLength(2);
    expect(c.listes.sites).toHaveLength(2);
    expect(c.listes.clients).toHaveLength(2);
    expect(c.listes.typesMouvement).toHaveLength(7);
    expect(c.listes.clotures).toHaveLength(4);
    expect(c.listes.typesTest).toHaveLength(2);
    expect(c.premiereLigneLibre.TabStock).toBe(c.schemas.TabStock.premiereLigne + 29);
    expect(c.premiereLigneLibre.TabMouvements).toBe(c.schemas.TabMouvements.premiereLigne + 16);
    expect(c.premiereLigneLibre.TabTests).toBe(c.schemas.TabTests.premiereLigne + 13);
    for (const l of c.lots) expect(l.identifiant.length).toBeGreaterThan(0);
  }, 60_000);

  it('refuse le format 1 avec le message D-09', async () => {
    await expect(lireClasseurV2(octets(CHEMIN_MINI))).rejects.toMatchObject({
      code: 'format_ancien',
      message: MESSAGE_FORMAT_ANCIEN,
    });
  }, 60_000);

  it('refuse un format inconnu', async () => {
    const zip = await ouvrirClasseur(octets(CHEMIN_MINI_V2));
    const xml = lireTexte(zip, 'xl/workbook.xml').replace(
      /(<definedName\b[^>]*name="SIRAS_FORMAT"[^>]*>)[^<]*(<\/definedName>)/,
      '$1"3"$2',
    );
    const nouveau = await regenererClasseur(zip, new Map([['xl/workbook.xml', xml]]));
    await expect(lireClasseurV2(nouveau)).rejects.toMatchObject({ code: 'format_inconnu' });
  }, 60_000);

  it('refuse la base entière quand une ligne du Stock n’a pas d’identifiant (D-18)', async () => {
    const zip = await ouvrirClasseur(octets(CHEMIN_MINI_V2));
    const schema = lireSchemasTables(zip).find((s) => s.nom === 'TabStock')!;
    const colId = schema.colonnes.find((c) => c.entete === 'Identifiant')!.lettre;
    const ref = `${colId}${schema.premiereLigne}`;
    const xml = lireTexte(zip, schema.cheminFeuille);
    const motif = new RegExp(`<c r="${ref}"( s="[0-9]+")?( t="[a-zA-Z]+")?(/>|>.*?</c>)`);
    const m = motif.exec(xml);
    expect(m, `cellule ${ref}`).not.toBeNull();
    const modifie = xml.replace(motif, `<c r="${ref}"${m![1] ?? ''}/>`);
    const nouveau = await regenererClasseur(zip, new Map([[schema.cheminFeuille, modifie]]));
    await expect(lireClasseurV2(nouveau)).rejects.toMatchObject({
      code: 'donnee_invalide',
      message: expect.stringContaining(`ligne ${schema.premiereLigne}`) as string,
    });
  }, 60_000);
});
