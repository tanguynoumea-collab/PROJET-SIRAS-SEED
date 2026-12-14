// Garde d'isolation du format 1 : rien dans src/ hors de domaine/v1 et domaine/migration n'importe src/domaine/v1/.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const racine = resolve(__dirname, '..');

// Un import dont le chemin passe par un dossier v1/.
const MOTIF_V1 = /from[ ]+['"][^'"]*(?:^|\/)v1\/[^'"]*['"]/;

const DOSSIERS_AUTORISES = ['src/domaine/v1/', 'src/domaine/migration/'];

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
  it('rien dans src/ hors de domaine/v1 et domaine/migration n’importe le format 1', () => {
    const fautifs = lister(join(racine, 'src'))
      .map((f) => f.slice(racine.length + 1).replace(/\\/g, '/'))
      .filter((f) => !DOSSIERS_AUTORISES.some((d) => f.startsWith(d)))
      .filter((f) => MOTIF_V1.test(readFileSync(join(racine, f), 'utf8')))
      .map((f) => f);
    expect(fautifs, `Import du format 1 depuis l'app : ${fautifs.join(', ')}`).toEqual([]);
  });

  it('le motif reconnaît un module v1 et pas un module voisin', () => {
    expect(MOTIF_V1.test("import { x } from '../domaine/v1/xlsx/lecture';")).toBe(true);
    expect(MOTIF_V1.test("import { x } from '../../v1/stock/stock';")).toBe(true);
    expect(MOTIF_V1.test('import { x } from "./v1/anomalies/formats";')).toBe(true);
    expect(MOTIF_V1.test("import { x } from '../domaine/xlsx/lectureV2';")).toBe(false);
    expect(MOTIF_V1.test("import { x } from '../domaine/recherche/rechercherLots';")).toBe(false);
  });
});
