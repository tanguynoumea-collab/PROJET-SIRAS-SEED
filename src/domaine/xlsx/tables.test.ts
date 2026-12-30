import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../../tests/fixtures/chemins';
import { lireSchemasTables, lireSchemas } from './schema';
import { lireTables } from './tables';
import { lireTexte, ouvrirClasseur, regenererClasseur } from './zip';

const octets = () => new Uint8Array(readFileSync(CHEMIN_MINI));

async function classeurEssai(): Promise<Uint8Array> {
  const z = new JSZip();
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  z.file(
    '[Content_Types].xml',
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
  );
  z.file(
    'xl/workbook.xml',
    `<?xml version="1.0"?><workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Essai" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  );
  z.file(
    'xl/_rels/workbook.xml.rels',
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  );
  z.file(
    'xl/worksheets/_rels/sheet1.xml.rels',
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/></Relationships>',
  );
  z.file(
    'xl/tables/table1.xml',
    `<?xml version="1.0"?><table xmlns="${ns}" id="1" name="TabEssai" displayName="TabEssai" ref="A1:B3"><tableColumns count="2"><tableColumn id="1" name="Nom"/><tableColumn id="2" name="Calc"><calculatedColumnFormula>IF(A2="","",1)</calculatedColumnFormula></tableColumn></tableColumns></table>`,
  );
  z.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0"?><worksheet xmlns="${ns}"><sheetData>` +
      '<row r="1"><c r="A1" t="inlineStr"><is><t>Nom</t></is></c><c r="B1" t="inlineStr"><is><t>Calc</t></is></c></row>' +
      '<row r="2"><c r="A2" t="inlineStr"><is><t>x</t></is></c><c r="B2" t="e"><v>#VALUE!</v></c></row>' +
      '<row r="3"><c r="A3"/><c r="B3"/></row>' +
      '</sheetData></worksheet>',
  );
  return new Uint8Array(await z.generateAsync({ type: 'uint8array' }));
}

describe('lireSchemasTables', () => {
  it('rend TabStock et TabSorties avec leurs colonnes calculées', async () => {
    const zip = await ouvrirClasseur(octets());
    const schemas = lireSchemasTables(zip);
    const noms = schemas.map((s) => s.nom);
    expect(noms).toContain('TabStock');
    expect(noms).toContain('TabSorties');
    const stock = schemas.find((s) => s.nom === 'TabStock');
    expect(stock?.premiereLigne).toBe(2);
    for (const lettre of ['A', 'C', 'K', 'Q', 'R']) {
      const c = stock?.colonnes.find((x) => x.lettre === lettre);
      expect(c?.calculee, lettre).toBe(true);
    }
    const a = stock?.colonnes[0];
    expect(a).toMatchObject({ lettre: 'A', index: 0 });
  });

  it('laisse lireSchemas inchangé', async () => {
    const zip = await ouvrirClasseur(octets());
    const v1 = lireSchemas(zip);
    const g = lireSchemasTables(zip).find((s) => s.nom === 'TabStock');
    expect(v1.stock.colonnes.map((c) => c.nom)).toEqual(g?.colonnes.map((c) => c.entete));
    expect(v1.stock.colonnes.map((c) => c.formule)).toEqual(g?.colonnes.map((c) => c.calculee));
  });
});

describe('lireTables', () => {
  it('lit les valeurs en cache des colonnes calculées', async () => {
    const { tables } = await lireTables(octets());
    const stock = tables.get('TabStock');
    expect(stock?.lignes.length).toBe(10);
    expect(stock?.lignes[0]?.ligne).toBe(2);
    const entetes = stock?.schema.colonnes.map((c) => c.entete) ?? [];
    expect(Object.keys(stock?.lignes[0]?.valeurs ?? {})).toEqual(entetes);
    expect(stock?.lignesVides).toBeGreaterThanOrEqual(0);
    const calculee = stock?.schema.colonnes.find((c) => c.calculee);
    expect(calculee).toBeDefined();
  });

  it('ne lit que les tableaux demandés, et refuse un nom inconnu', async () => {
    const { tables } = await lireTables(octets(), { tables: ['TabSorties'] });
    expect([...tables.keys()]).toEqual(['TabSorties']);
    await expect(lireTables(octets(), { tables: ['TabNexistePas'] })).rejects.toMatchObject({
      code: 'table_absente',
    });
  });

  it('rend null une cellule en erreur et la signale', async () => {
    const { tables, erreurs } = await lireTables(await classeurEssai());
    const t = tables.get('TabEssai');
    expect(t?.lignes).toEqual([{ ligne: 2, valeurs: { Nom: 'x', Calc: null } }]);
    expect(t?.lignesVides).toBe(1);
    expect(erreurs).toEqual([{ table: 'TabEssai', ligne: 2, entete: 'Calc', code: '#VALUE!' }]);
  });

  it('parCellule lit une colonne calculée et liste ses cellules à formule (D-08)', async () => {
    const zip = await ouvrirClasseur(await classeurEssai());
    const xml = lireTexte(zip, 'xl/worksheets/sheet1.xml').replace(
      '<c r="B3"/>',
      '<c r="B3"><f>1+1</f><v>2</v></c>',
    );
    const avec = await regenererClasseur(zip, new Map([['xl/worksheets/sheet1.xml', xml]]));
    const lu = await lireTables(avec, {
      saisieSeulement: true,
      parCellule: { TabEssai: ['Calc'] },
    });
    expect(lu.tables.get('TabEssai')?.lignes).toEqual([
      { ligne: 2, valeurs: { Nom: 'x', Calc: null } },
      { ligne: 3, valeurs: { Nom: null, Calc: 2 } },
    ]);
    expect(lu.erreurs).toEqual([{ table: 'TabEssai', ligne: 2, entete: 'Calc', code: '#VALUE!' }]);
    expect(lu.formules).toEqual([{ table: 'TabEssai', ligne: 3, entete: 'Calc' }]);
    const sans = await lireTables(avec, { saisieSeulement: true });
    expect(sans.tables.get('TabEssai')?.lignes).toEqual([{ ligne: 2, valeurs: { Nom: 'x' } }]);
    expect(sans.erreurs).toEqual([]);
    expect(sans.formules).toEqual([]);
  });

  it('garde les lignes vides sur demande', async () => {
    const { tables } = await lireTables(await classeurEssai(), { garderVides: true });
    expect(tables.get('TabEssai')?.lignes).toHaveLength(2);
  });

  it('saisieSeulement ignore les colonnes calculées et leurs erreurs en cache', async () => {
    const { tables, erreurs } = await lireTables(await classeurEssai(), { saisieSeulement: true });
    const t = tables.get('TabEssai');
    expect(t?.lignes).toEqual([{ ligne: 2, valeurs: { Nom: 'x' } }]);
    expect(erreurs).toEqual([]);
  });
});
