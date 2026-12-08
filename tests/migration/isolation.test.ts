// Isolation du code de migration : jamais importé par l'app, jamais dans dist/.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MARQUEUR_MIGRATION_V2 } from '../../src/domaine/migration/marqueur';

const racine = resolve(__dirname, '..', '..');
const src = join(racine, 'src');
const dossierMigration = join(src, 'domaine', 'migration') + sep;

function lister(dossier: string): string[] {
  const sortie: string[] = [];
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, e.name);
    if (e.isDirectory()) sortie.push(...lister(chemin));
    else if (/\.tsx?$/.test(e.name)) sortie.push(chemin);
  }
  return sortie;
}

describe('isolation du code de migration', () => {
  it('aucun fichier de src/ hors src/domaine/migration/ n’importe un chemin migration/', () => {
    const motif = /from\s+['"][^'"]*migration\/[^'"]*['"]/;
    const fautifs = lister(src)
      .filter((f) => !f.startsWith(dossierMigration))
      .filter((f) => motif.test(readFileSync(f, 'utf8')))
      .map((f) => f.slice(racine.length + 1));
    expect(fautifs).toEqual([]);
  });

  it('verifier-dist refuse le marqueur de migration', () => {
    const garde = readFileSync(join(racine, 'scripts', 'verifier-dist.mjs'), 'utf8');
    expect(garde).toContain(MARQUEUR_MIGRATION_V2);
  });
});
