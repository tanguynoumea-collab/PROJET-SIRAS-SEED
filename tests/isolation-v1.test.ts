// Garde d'isolation du format 1 : l'app (src/ui, src/store, src/base) ne dépend que du format 2.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const racine = resolve(__dirname, '..');

const CHEMINS_V1 = ['domaine/stock/stock'];
const DOSSIERS_V1 = ['domaine/anomalies/', 'domaine/v1/', '/v1/'];

function echapper(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, (c) => '\\' + c);
}

// Un import dont le chemin se termine exactement par un module v1, ou passe par un dossier v1.
const MOTIF_V1 = new RegExp(
  'from[ ]+[\'"][^\'"]*(?:(?:' +
    CHEMINS_V1.map(echapper).join('|') +
    ')|(?:' +
    DOSSIERS_V1.map(echapper).join('|') +
    ')[^\'"]*)[\'"]',
);

function lister(dossier: string): string[] {
  if (!existsSync(dossier)) return [];
  const sortie: string[] = [];
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, e.name);
    if (e.isDirectory()) sortie.push(...lister(chemin));
    else if (/\.tsx?$/.test(e.name) && !e.name.includes('.test.')) sortie.push(chemin);
  }
  return sortie;
}

describe('isolation du format 1', () => {
  it('aucun fichier de src/ui, src/store, src/base n’importe un module du format 1', () => {
    const fautifs = ['ui', 'store', 'base']
      .flatMap((d) => lister(join(racine, 'src', d)))
      .filter((f) => MOTIF_V1.test(readFileSync(f, 'utf8')))
      .map((f) => f.slice(racine.length + 1));
    expect(fautifs, `Import du format 1 depuis l'app : ${fautifs.join(', ')}`).toEqual([]);
  });

  it('le motif reconnaît un module v1 et pas un module voisin', () => {
    expect(MOTIF_V1.test("import { x } from '../domaine/v1/xlsx/lecture';")).toBe(true);
    expect(MOTIF_V1.test("import { x } from '../../v1/modele/colonnes';")).toBe(true);
    expect(MOTIF_V1.test("import { x } from '../domaine/xlsx/lectureV2';")).toBe(false);
    expect(MOTIF_V1.test("import { x } from '../domaine/anomalies/detecter';")).toBe(true);
    expect(MOTIF_V1.test("import { x } from '../domaine/recherche/rechercherLots';")).toBe(false);
  });
});
