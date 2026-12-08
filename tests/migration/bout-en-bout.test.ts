// Chaîne de migration sans Excel (--plan-seulement) sur l'inventaire v1 synthétique.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const racine = resolve(__dirname, '..', '..');
const SOURCE = 'tests/fixtures/mini-classeur.xlsx';
const DECISIONS = 'tests/fixtures/v2/decisions-mini.json';
const temporaires: string[] = [];

function dossierTemp(): string {
  const d = mkdtempSync(join(tmpdir(), 'siras-migr-'));
  temporaires.push(d);
  return d;
}

function lancer(args: string[]): { code: number; sortie: string } {
  try {
    const sortie = execFileSync(
      process.execPath,
      ['--import', 'tsx', 'scripts/migration/migrer.ts', ...args],
      { cwd: racine, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    return { code: 0, sortie };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string };
    return { code: err.status ?? 1, sortie: `${err.stdout ?? ''}${err.stderr ?? ''}` };
  }
}

afterAll(() => {
  for (const d of temporaires) rmSync(d, { recursive: true, force: true });
});

describe('migrer.ts --plan-seulement', () => {
  it('écrit le plan et les rapports d’anomalies, identiques d’une exécution à l’autre', () => {
    const a = dossierTemp();
    const b = dossierTemp();
    const r1 = lancer([
      '--source',
      SOURCE,
      '--decisions',
      DECISIONS,
      '--sortie',
      a,
      '--plan-seulement',
    ]);
    expect(r1.code, r1.sortie).toBe(0);
    for (const f of ['plan.json', 'RAPPORT_ANOMALIES_V2.md', 'anomalies-v2.csv']) {
      expect(existsSync(join(a, f)), f).toBe(true);
    }
    const r2 = lancer([
      '--source',
      SOURCE,
      '--decisions',
      DECISIONS,
      '--sortie',
      b,
      '--plan-seulement',
    ]);
    expect(r2.code, r2.sortie).toBe(0);
    expect(readFileSync(join(a, 'plan.json')).equals(readFileSync(join(b, 'plan.json')))).toBe(
      true,
    );
  }, 60_000);

  it('refuse de tourner sans fichier de décisions', () => {
    const r = lancer([
      '--source',
      SOURCE,
      '--decisions',
      join(dossierTemp(), 'absent.json'),
      '--sortie',
      dossierTemp(),
      '--plan-seulement',
    ]);
    expect(r.code).toBe(2);
    expect(r.sortie).toContain('La migration refuse de tourner sans fichier de décisions (D-07)');
  }, 60_000);

  it('refuse d’écrire dans un dossier du dépôt non ignoré, sans rien créer', () => {
    const r = lancer([
      '--source',
      SOURCE,
      '--decisions',
      DECISIONS,
      '--sortie',
      'tests/tmp-migration',
      '--plan-seulement',
    ]);
    expect(r.code).toBe(2);
    expect(r.sortie).toContain('suivi par git');
    expect(existsSync(join(racine, 'tests', 'tmp-migration'))).toBe(false);
  }, 60_000);

  it('refuse une source inexistante', () => {
    const r = lancer([
      '--source',
      join(dossierTemp(), 'absente.xlsx'),
      '--decisions',
      DECISIONS,
      '--sortie',
      dossierTemp(),
      '--plan-seulement',
    ]);
    expect(r.code).toBe(2);
  }, 60_000);
});
