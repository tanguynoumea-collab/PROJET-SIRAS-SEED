import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { empreinteContenu } from '../../src/domaine/migration/contenu';
import { lireTables } from '../../src/domaine/xlsx/tables';
import { lireTexte, ouvrirClasseur } from '../../src/domaine/xlsx/zip';

// Preuve locale MIGR-01 à MIGR-03 : le classeur v2 produit par la migration de la vraie base, relu sans Excel.
// Sauté sans données (le dépôt public n'en porte aucune). Aucune valeur réelle ici : des comptes et un condensat.
const V2 = process.env['SIRAS_V2'] ?? 'donnees/migration/Stock_graines_v2.xlsx';
const CONTROLE = process.env['SIRAS_CONTROLE'] ?? 'donnees/migration/controle.json';

interface Controle {
  verdict: { ok: boolean; motifs: string[] };
  empreinteContenu: string;
}

describe.skipIf(!existsSync(V2) || !existsSync(CONTROLE))(
  'classeur v2 réel (MIGR-01 à MIGR-03)',
  () => {
    let bytes: Uint8Array;
    let controle: Controle;

    beforeAll(() => {
      bytes = new Uint8Array(readFileSync(V2));
      controle = JSON.parse(readFileSync(CONTROLE, 'utf8')) as Controle;
    });

    it('le verdict du contrôle est positif', () => {
      expect(controle.verdict.ok).toBe(true);
      expect(controle.verdict.motifs).toEqual([]);
    });

    it('les tableaux se relisent sans cellule en erreur et avec les lignes préformatées', async () => {
      const { tables, erreurs } = await lireTables(bytes);
      expect(erreurs).toEqual([]);
      const lignes = (nom: string): number => {
        const s = tables.get(nom)?.schema;
        if (s === undefined) throw new Error(`Tableau absent : ${nom}`);
        return s.derniereLigne - s.premiereLigne + 1;
      };
      expect(lignes('TabStock')).toBeGreaterThanOrEqual(5000);
      expect(lignes('TabMouvements')).toBeGreaterThanOrEqual(10000);
    }, 120_000);

    it("aucune feuille « Assistant » n'est restée", async () => {
      const zip = await ouvrirClasseur(bytes);
      const noms = [...lireTexte(zip, 'xl/workbook.xml').matchAll(/<sheet\s[^>]*?name="([^"]*)"/g)];
      expect(noms.length).toBeGreaterThan(0);
      expect(noms.some((m) => (m[1] ?? '').includes('Assistant'))).toBe(false);
    });

    it("l'empreinte de contenu égale celle du contrôle", async () => {
      expect((await empreinteContenu(bytes)).sha256).toBe(controle.empreinteContenu);
    }, 120_000);
  },
);
