// Le dossier donnees/ entier est ignoré (SEC-108) : un fichier posé à sa racine ou dans un nouveau
// sous-dossier peut venir d'une base réelle, et le dépôt est public.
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

describe('donnees/ ignoré en entier (SEC-108)', () => {
  it.each([
    'donnees/classeur-fictif.xlsx',
    'donnees/nouveau/sous-dossier/fictif.json',
    'donnees/recette/recette-v2.xlsx',
    'donnees/recette/sous/dossier/Stock_graines_v2.xlsx',
  ])('%s est ignoré par git', (chemin) => {
    expect(estIgnore(chemin), "donnees/ n'est pas ignoré par git : dépôt public exposé").toBe(true);
  });
});
