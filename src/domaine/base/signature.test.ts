import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { avecEspeces, type EspeceFictive } from '../../../tests/fixtures/attributsV2';
import { CHEMIN_MINI, CHEMIN_MINI_V2 } from '../../../tests/fixtures/chemins';
import { ajouterLignes } from '../xlsx/ajouterLignes';
import { aFullCalcOnLoad } from '../xlsx/fullCalc';
import { comparerParties } from '../xlsx/integrite';
import { lireClasseurV2 } from '../xlsx/lectureV2';
import { lireSchemasTables } from '../xlsx/schema';
import { lireTexte, ouvrirClasseur, regenererClasseur } from '../xlsx/zip';
import {
  empreinteContenuV2,
  empreinteEspeces,
  lireSignature,
  nomExport,
  preparerExport,
  signerClasseur,
  validerExportSiras,
} from './signature';

const mini = new Uint8Array(readFileSync(CHEMIN_MINI));
const miniV2 = new Uint8Array(readFileSync(CHEMIN_MINI_V2));
const DATE = '2026-12-04T10:00:00.000Z';

/**
 * Change la valeur de la première cellule non vide de la colonne `entete` de `table`, dans le XML de la
 * feuille : nombre (`<v>`) remplacé, texte converti en `inlineStr`. Le reste du classeur est intact.
 */
async function modifierValeur(
  octets: Uint8Array,
  table: string,
  entete: string,
  nouvelle: number | string,
): Promise<Uint8Array> {
  const zip = await ouvrirClasseur(octets);
  const schema = lireSchemasTables(zip).find((t) => t.nom === table);
  const colonne = schema?.colonnes.find((c) => c.entete === entete);
  if (schema === undefined || colonne === undefined) throw new Error(`${table}/${entete} absent`);
  const xml = lireTexte(zip, schema.cheminFeuille);
  const re = new RegExp(`<c r="${colonne.lettre}([0-9]+)"([^>]*[^/])?>(<v>[^<]*</v>)</c>`, 'g');
  // Les lignes de données seulement : l'en-tête du tableau est aussi dans la feuille.
  const m = [...xml.matchAll(re)].find((x) => Number(x[1]) >= schema.premiereLigne) ?? null;
  if (m === null) throw new Error(`aucune valeur dans ${table}/${entete}`);
  const attrs = (m[2] ?? '').replace(/\s+t="[^"]*"/, '');
  const cellule =
    typeof nouvelle === 'number'
      ? `<c r="${colonne.lettre}${m[1]}"${attrs}><v>${nouvelle}</v></c>`
      : `<c r="${colonne.lettre}${m[1]}"${attrs} t="inlineStr"><is><t>${nouvelle}</t></is></c>`;
  const modifie = xml.replace(m[0], cellule);
  return regenererClasseur(zip, new Map([[schema.cheminFeuille, modifie]]));
}

describe('signature des exports', () => {
  it('signer un classeur v1 lève : seul le format 2 est signé', async () => {
    await expect(signerClasseur(mini, DATE)).rejects.toThrow('seul le format 2 est signé');
  });

  it('signe en ne touchant que 3 parties et en en ajoutant 1', async () => {
    const signe = await signerClasseur(miniV2, DATE);
    const avant = await ouvrirClasseur(miniV2);
    const apres = await ouvrirClasseur(signe);
    const d = comparerParties(avant, apres);
    expect(d.ajoutees).toEqual(['docProps/custom.xml']);
    expect(d.manquantes).toEqual([]);
    for (const m of d.modifiees) {
      expect(['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml']).toContain(m);
    }
    expect(lireSignature(apres)?.empreinte).toMatch(/^[0-9a-f]{64}$/);
    expect(lireSignature(avant)).toBeNull();
  });

  it('signer deux fois ne duplique rien', async () => {
    const deux = await signerClasseur(
      await signerClasseur(miniV2, DATE),
      '2027-01-01T00:00:00.000Z',
    );
    const zip = await ouvrirClasseur(deux);
    const compte = (t: string, re: RegExp): number => (t.match(re) ?? []).length;
    expect(compte(lireTexte(zip, '[Content_Types].xml'), /custom\.xml/g)).toBe(1);
    expect(compte(lireTexte(zip, '_rels/.rels'), /relationships\/custom-properties/g)).toBe(1);
    expect(compte(lireTexte(zip, 'docProps/custom.xml'), /name="SIRAS_APP"/g)).toBe(1);
    expect(lireSignature(zip)?.exporteLe).toBe('2027-01-01T00:00:00.000Z');
  });

  it('refuse non signé, illisible, export v1 signé 1', async () => {
    expect(await validerExportSiras(miniV2)).toMatchObject({ ok: false, code: 'non_signe' });
    expect(await validerExportSiras(new Uint8Array([1, 2, 3, 4]))).toMatchObject({
      ok: false,
      code: 'pas_un_classeur',
    });
    // Export v1 (SIRAS_FORMAT = 1) : refusé depuis la phase 6 (D-09).
    const zip = await ouvrirClasseur(mini);
    const custom = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="SIRAS_APP"><vt:lpwstr>siras-seed</vt:lpwstr></property><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="3" name="SIRAS_FORMAT"><vt:lpwstr>1</vt:lpwstr></property></Properties>`;
    const v1Signe = await regenererClasseur(zip, new Map([['docProps/custom.xml', custom]]));
    expect(await validerExportSiras(v1Signe)).toMatchObject({
      ok: false,
      code: 'format_inconnu',
    });
  });

  it("nomme l'export avec la date locale", () => {
    expect(nomExport(new Date(2026, 11, 4, 23, 30))).toBe('Stock_graines_2026-12-04.xlsx');
  });

  it("prépare l'export : signé, fullCalc posé, valide", async () => {
    const r = await preparerExport(miniV2, new Date(2026, 11, 4, 23, 30));
    expect(r.nom).toBe('Stock_graines_2026-12-04.xlsx');
    const zip = await ouvrirClasseur(r.octets);
    expect(aFullCalcOnLoad(lireTexte(zip, 'xl/workbook.xml'))).toBe(true);
    expect((await validerExportSiras(r.octets)).ok).toBe(true);
  });

  describe('classeur v2', () => {
    it('signe en format 2 et valide : lots et mouvements comptés', async () => {
      const signe = await signerClasseur(miniV2, DATE);
      const sig = lireSignature(await ouvrirClasseur(signe));
      expect(sig).toMatchObject({ app: 'siras-seed', format: '2', exporteLe: DATE });
      const r = await validerExportSiras(signe);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      const c = await lireClasseurV2(miniV2);
      expect(r.classeurV2.lots.length).toBe(c.lots.length);
      expect(r.resume.lots).toBe(c.lots.length);
      expect(r.resume.mouvements).toBe(c.mouvements.length);
    });

    it('refuse un export v2 modifié depuis sa signature', async () => {
      const signe = await signerClasseur(miniV2, DATE);
      const ajoute = await ajouterLignes(signe, [
        {
          table: 'TabStock',
          valeurs: { Identifiant: { type: 'texte', valeur: 'TST-269999' } },
        },
      ]);
      expect(await validerExportSiras(ajoute.bytes)).toMatchObject({
        ok: false,
        code: 'modifie',
      });
    });

    it('accepte un export signé non modifié (témoin)', async () => {
      const signe = await signerClasseur(miniV2, DATE);
      expect(await validerExportSiras(signe)).toMatchObject({ ok: true });
    });

    it.each([
      ['TabStock', 'Masse triée (g)', 4242],
      ['TabMouvements', 'Masse (g)', 4242],
      ['TabTests', 'Graines par gramme', 4242],
      ['TabEspeces', 'Espèce', 'Espèce falsifiée'],
    ] as const)(
      'refuse un export dont une valeur existante de %s (%s) a été changée',
      async (table, entete, nouvelle) => {
        const signe = await signerClasseur(miniV2, DATE);
        const falsifie = await modifierValeur(signe, table, entete, nouvelle);
        expect(await validerExportSiras(falsifie)).toMatchObject({ ok: false, code: 'modifie' });
      },
    );

    it('refuse un classeur v2 portant une signature de format 1', async () => {
      const signe = await signerClasseur(miniV2, DATE);
      const zip = await ouvrirClasseur(signe);
      const custom = lireTexte(zip, 'docProps/custom.xml').replace(
        /(SIRAS_FORMAT"><vt:lpwstr>)2/,
        '$11',
      );
      const autre = await regenererClasseur(zip, new Map([['docProps/custom.xml', custom]]));
      expect(await validerExportSiras(autre)).toMatchObject({
        ok: false,
        code: 'format_inconnu',
      });
    });
  });
});

describe('empreinte des espèces (D-03)', () => {
  const noms: EspeceFictive[] = [
    { code: 'EXF', espece: 'Exemplum fictum' },
    { code: 'EXA', espece: 'Exemplum alterum' },
    { code: 'EXT', espece: 'Exemplum tertium' },
  ];
  const remplies: EspeceFictive[] = [
    {
      ...noms[0]!,
      attributs: { famille: 'Fictaceae', dureeConservation: 24, seuilMinimal: 12.5 },
    },
    { ...noms[1]!, attributs: { port: 'Arbre' } },
    noms[2]!,
  ];
  const illisibles: EspeceFictive[] = [
    { ...noms[0]!, attributs: { dureeConservation: 'deux ans', seuilMinimal: -1 } },
    noms[1]!,
    noms[2]!,
  ];

  const signee = async (especes: EspeceFictive[]): Promise<Uint8Array> =>
    signerClasseur(await avecEspeces(miniV2, especes), DATE);

  async function reecrireCustom(
    octets: Uint8Array,
    changer: (xml: string) => string,
  ): Promise<Uint8Array> {
    const zip = await ouvrirClasseur(octets);
    const avant = lireTexte(zip, 'docProps/custom.xml');
    const apres = changer(avant);
    expect(apres).not.toBe(avant);
    return regenererClasseur(zip, new Map([['docProps/custom.xml', apres]]));
  }

  const PROPRIETE =
    /<property\b[^>]*name="SIRAS_EMPREINTE_ESPECES"[^>]*><vt:lpwstr>[^<]*<\/vt:lpwstr><\/property>/;

  it("l'empreinte principale ignore les attributs : vides, remplis ou illisibles", async () => {
    const lues = await Promise.all(
      [noms, remplies, illisibles].map(async (e) => lireClasseurV2(await avecEspeces(miniV2, e))),
    );
    const principales = await Promise.all(lues.map(empreinteContenuV2));
    expect(new Set(principales).size).toBe(1);
    const especes = await Promise.all(lues.map(empreinteEspeces));
    expect(new Set(especes).size).toBe(3);
  });

  it('signe les deux empreintes, chacune de 64 hex', async () => {
    const sig = lireSignature(await ouvrirClasseur(await signee(remplies)));
    expect(sig?.empreinte).toMatch(/^[0-9a-f]{64}$/);
    expect(sig?.empreinteEspeces).toMatch(/^[0-9a-f]{64}$/);
  });

  it('accepte un export sans empreinte des espèces', async () => {
    const sans = await reecrireCustom(await signee(remplies), (x) => x.replace(PROPRIETE, ''));
    expect(lireSignature(await ouvrirClasseur(sans))?.empreinteEspeces).toBeNull();
    expect(await validerExportSiras(sans)).toMatchObject({ ok: true });
  });

  it('refuse un seuil changé dans la feuille après signature', async () => {
    const falsifie = await modifierValeur(
      await signee(remplies),
      'TabEspeces',
      'Seuil minimal (g)',
      4242,
    );
    expect(await validerExportSiras(falsifie)).toMatchObject({ ok: false, code: 'modifie' });
  });

  it.each(['', '0'.repeat(64)])(
    'refuse une empreinte des espèces présente mais fausse : « %s »',
    async (valeur) => {
      const faux = await reecrireCustom(await signee(remplies), (x) =>
        x.replace(/(SIRAS_EMPREINTE_ESPECES"><vt:lpwstr>)[^<]*/, `$1${valeur}`),
      );
      expect(lireSignature(await ouvrirClasseur(faux))?.empreinteEspeces).toBe(valeur);
      expect(await validerExportSiras(faux)).toMatchObject({ ok: false, code: 'modifie' });
    },
  );

  it('résume le nombre d’espèces renseignées', async () => {
    expect(await validerExportSiras(await signee(remplies))).toMatchObject({
      ok: true,
      resume: { especesRenseignees: 2 },
    });
    expect(await validerExportSiras(await signee(illisibles))).toMatchObject({
      ok: true,
      resume: { especesRenseignees: 0 },
    });
  });

  it('signer deux fois ne laisse qu’une empreinte des espèces', async () => {
    const deux = await signerClasseur(await signee(remplies), DATE);
    const xml = lireTexte(await ouvrirClasseur(deux), 'docProps/custom.xml');
    expect(xml.match(/name="SIRAS_EMPREINTE_ESPECES"/g)).toHaveLength(1);
  });
});
