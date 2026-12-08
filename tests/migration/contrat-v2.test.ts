// Contrat de structure du classeur v2 (D-04), prouvé sur la fixture écrite par Excel, sans Excel.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { SPEC_V2, colonnesSaisie } from '../../src/domaine/modele/colonnesV2';
import type { PlanV2 } from '../../src/domaine/migration/planV2';
import { indexColonne, lettreColonne, lireSchemasTables } from '../../src/domaine/xlsx/schema';
import { lireTexte, ouvrirClasseur, type ZipClasseur } from '../../src/domaine/xlsx/zip';

const racine = resolve(__dirname, '..', '..');
const fixture = resolve(racine, 'tests/fixtures/v2/mini-v2.xlsx');
const planJson = resolve(racine, 'tests/fixtures/v2/plan-mini-v2.json');

let zip: ZipClasseur;
let plan: PlanV2;
let schemas: ReturnType<typeof lireSchemasTables>;
let workbook: string;

const decoder = (s: string): string =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

function decomposerAncre(ancre: string): { col: number; ligne: number } {
  const m = /^([A-Z]+)([0-9]+)$/.exec(ancre);
  if (m === null) throw new Error(`Ancre illisible : ${ancre}`);
  return { col: indexColonne(m[1]!), ligne: Number(m[2]) };
}

beforeAll(async () => {
  zip = await ouvrirClasseur(new Uint8Array(readFileSync(fixture)));
  plan = JSON.parse(readFileSync(planJson, 'utf8')) as PlanV2;
  schemas = lireSchemasTables(zip);
  workbook = lireTexte(zip, 'xl/workbook.xml');
}, 60_000);

describe('contrat de structure v2', () => {
  it('feuilles dans l’ordre de la spécification, sans onglet Assistant', () => {
    const noms = [...workbook.matchAll(/<sheet\s[^>]*name="([^"]*)"/g)].map((m) => decoder(m[1]!));
    expect(noms).toEqual([...SPEC_V2.feuilles]);
    expect(noms.some((n) => n.includes('Assistant'))).toBe(false);
  });

  it.each(SPEC_V2.tables.map((t) => [t.nom, t] as const))('tableau %s', (nom, table) => {
    const schema = schemas.find((s) => s.nom === nom);
    expect(schema, `tableau ${nom} absent`).toBeDefined();
    expect(schema!.feuille).toBe(table.feuille);
    const { col, ligne } = decomposerAncre(table.ancre);
    const pre = plan.tables[nom]!.preformatees;
    const derniere = lettreColonne(col + table.colonnes.length - 1);
    expect(schema!.ref).toBe(`${table.ancre}:${derniere}${ligne + pre}`);
    expect(schema!.colonnes.map((c) => c.entete)).toEqual(table.colonnes.map((c) => c.entete));
    table.colonnes.forEach((c, i) => {
      const lue = schema!.colonnes[i]!;
      expect(lue.calculee, `${nom}[${c.entete}] calculée`).toBe(c.role === 'calculee');
      if (c.role === 'calculee') expect(lue.formule, `${nom}[${c.entete}] formule`).not.toBeNull();
    });
  });

  it('noms définis : listes en plage dynamique, SIRAS_FORMAT, aucun _xludf', () => {
    const noms = new Map(
      [...workbook.matchAll(/<definedName\s[^>]*name="([^"]*)"[^>]*>([^<]*)<\/definedName>/g)].map(
        (m) => [m[1]!, decoder(m[2]!)] as const,
      ),
    );
    const sansQuotes = (s: string): string => s.replace(/'/g, '');
    for (const n of SPEC_V2.noms) {
      expect(noms.has(n.nom), `nom ${n.nom} absent`).toBe(true);
      if (n.nom.startsWith('Liste_')) {
        expect(sansQuotes(noms.get(n.nom)!)).toBe(sansQuotes(n.refersTo.slice(1)));
      }
    }
    expect(noms.has('SIRAS_FORMAT')).toBe(true);
    expect(workbook).not.toContain('_xludf');
    expect(/<calcPr\b[^>]*calcMode="manual"/.test(workbook)).toBe(false);
  });

  it('validations sur la plage entière de chaque colonne à liste', () => {
    for (const table of SPEC_V2.tables) {
      const schema = schemas.find((s) => s.nom === table.nom)!;
      const xml = lireTexte(zip, schema.cheminFeuille);
      const { col, ligne } = decomposerAncre(table.ancre);
      const pre = plan.tables[table.nom]!.preformatees;
      table.colonnes.forEach((c, i) => {
        if (c.liste === undefined) return;
        const l = lettreColonne(col + i);
        const sqref = `${l}${ligne + 1}:${l}${ligne + pre}`;
        const trouvees = [...xml.matchAll(/<dataValidation\b[^>]*>[\s\S]*?<\/dataValidation>/g)]
          .map((m) => m[0])
          .filter((v) => v.includes(`sqref="${sqref}"`));
        expect(trouvees.length, `${table.nom}[${c.entete}] ${sqref}`).toBe(1);
        expect(trouvees[0]).toContain(`<formula1>${c.liste}</formula1>`);
      });
    }
  });

  it('mises en forme de statut sur la plage de données de Statut', () => {
    const table = SPEC_V2.tables.find((t) => t.nom === 'TabStock')!;
    const schema = schemas.find((s) => s.nom === 'TabStock')!;
    const xml = lireTexte(zip, schema.cheminFeuille);
    const { col, ligne } = decomposerAncre(table.ancre);
    const i = table.colonnes.findIndex((c) => c.entete === 'Statut');
    const l = lettreColonne(col + i);
    const sqref = `${l}${ligne + 1}:${l}${ligne + plan.tables['TabStock']!.preformatees}`;
    const bloc = new RegExp(
      `<conditionalFormatting sqref="${sqref}">([\\s\\S]*?)</conditionalFormatting>`,
    ).exec(xml);
    expect(bloc, `conditionalFormatting ${sqref}`).not.toBeNull();
    expect((bloc![1]!.match(/<cfRule\b/g) ?? []).length).toBe(table.couleurs.length);
  });

  it.each(['TabStock', 'TabMouvements', 'TabTests'])(
    '%s : cellules vides stylées sur toutes les lignes préformatées',
    (nom) => {
      const table = SPEC_V2.tables.find((t) => t.nom === nom)!;
      const schema = schemas.find((s) => s.nom === nom)!;
      const xml = lireTexte(zip, schema.cheminFeuille);
      const vides = new Set(
        [...xml.matchAll(/<c r="([A-Z]+[0-9]+)" s="[0-9]+"\/>/g)].map((m) => m[1]!),
      );
      const { col, ligne } = decomposerAncre(table.ancre);
      const { lignes, preformatees } = plan.tables[nom]!;
      const manquantes: string[] = [];
      table.colonnes.forEach((c, i) => {
        if (c.role !== 'saisie') return;
        const l = lettreColonne(col + i);
        for (let r = ligne + lignes + 1; r <= ligne + preformatees; r++) {
          if (!vides.has(`${l}${r}`)) manquantes.push(`${l}${r}`);
        }
      });
      expect(manquantes.slice(0, 10)).toEqual([]);
      expect(colonnesSaisie(table).length).toBeGreaterThan(0);
    },
  );

  it('aucune cellule en erreur ni formule partagée', () => {
    for (const chemin of zip.ordre.filter((p) => /^xl\/worksheets\/sheet[0-9]+\.xml$/.test(p))) {
      const xml = lireTexte(zip, chemin);
      expect(xml.includes('t="e"'), `${chemin} contient t="e"`).toBe(false);
      expect(xml.includes('t="shared"'), `${chemin} contient t="shared"`).toBe(false);
    }
  });

  it('l’onglet Instructions annonce le format 2', () => {
    const textes = lireTexte(zip, 'xl/sharedStrings.xml');
    expect(textes).toContain('format 2');
    const feuille = lireTexte(zip, 'xl/worksheets/sheet1.xml');
    expect(feuille).toContain('<c r="A1"');
  });
});
