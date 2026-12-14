// Phase 5 : les sorties de la migration contiennent des données réelles ; le dépôt est public.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const racine = resolve(__dirname, '..', '..');

function estIgnore(chemin: string): boolean {
  try {
    execFileSync('git', ['check-ignore', '-q', chemin], { cwd: racine, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

describe('donnees/migration ignoré (phase 5)', () => {
  it.each([
    'donnees/migration/plan.json',
    'donnees/migration/sous/dossier/Stock_graines_v2.xlsx',
    'donnees/migration/inventaire/plan.json',
    'donnees/prepare/inventaire/Stock_graines_base_v1.xlsx',
  ])('%s est ignoré par git', (chemin) => {
    expect(
      estIgnore(chemin),
      "donnees/migration/ n'est pas ignoré par git : dépôt public exposé",
    ).toBe(true);
  });
});
