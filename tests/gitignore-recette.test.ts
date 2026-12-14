// Phase 6 : les classeurs de recette sont écrits par l'app, parfois à partir d'une base réelle ;
// le dépôt est public.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const racine = resolve(__dirname, '..');

function estIgnore(chemin: string): boolean {
  try {
    execFileSync('git', ['check-ignore', '-q', chemin], { cwd: racine, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

describe('donnees/recette ignoré (phase 6)', () => {
  it.each([
    'donnees/recette/recette-v2.xlsx',
    'donnees/recette/sous/dossier/Stock_graines_v2.xlsx',
  ])('%s est ignoré par git', (chemin) => {
    expect(
      estIgnore(chemin),
      "donnees/recette/ n'est pas ignoré par git : dépôt public exposé",
    ).toBe(true);
  });
});
