// Gardes de livraison : phrases du guide, retrait de l'annexe (D-07), dépôt public sans données (D-06).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f: string): string => readFileSync(join(racine, f), 'utf8');
const LIEN = 'https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED';

// Fichiers de .planning/ : absents d'un dépôt allégé, les vérifications sont alors ignorées explicitement.
const planning = ['.planning/REQUIREMENTS.md', '.planning/PROJECT.md', '.planning/ROADMAP.md'];
const planningPresent = planning.every((f) => existsSync(join(racine, f)));

describe('GUIDE.md', () => {
  const guide = lire('GUIDE.md');
  it('contient les deux phrases à coller mot pour mot', () => {
    expect(guide).toContain(`Installe SIRAS Seed depuis ${LIEN}`);
    expect(guide).toContain(`Mets à jour SIRAS Seed depuis ${LIEN}`);
  });
  it('évite le jargon technique', () => {
    for (const mot of ['artifact', 'db', 'seq', 'npm']) {
      expect(new RegExp(`\\b${mot}\\b`, 'i').test(guide), mot).toBe(false);
    }
  });
});

describe('INSTALLATION.md, mise à jour (D-07)', () => {
  const texte = lire('INSTALLATION.md');
  it("exige la preuve du pointeur avant de retirer l'annexe", () => {
    expect(texte).toContain('base/pointeur');
    expect(texte).toContain('"base/SIRAS_base.json": null');
    expect(texte).toContain("ne retire PAS l'annexe");
    expect(texte).not.toContain("ne l'associe pas à null");
  });
});

describe('dépôt public (D-06)', () => {
  const fichiers = ['README.md', 'GUIDE.md', 'INSTALLATION.md', 'CLAUDE.md'];
  it('aucun texte ne parle de dépôt privé', () => {
    for (const f of fichiers) expect(/dépôt (GitHub )?privé/i.test(lire(f)), f).toBe(false);
  });
  it.skipIf(!planningPresent)('les textes de .planning/ non plus', () => {
    for (const f of planning) expect(/dépôt (GitHub )?privé/i.test(lire(f)), f).toBe(false);
  });
  it("git ne suit aucune donnée de l'utilisatrice", () => {
    let liste: string;
    try {
      liste = execFileSync('git', ['ls-files'], {
        cwd: racine,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      });
    } catch {
      if (!existsSync(join(racine, '.git'))) return; // pas un dépôt git : rien à contrôler
      throw new Error(
        'garde de livraison présente mais git indisponible : contrôle impossible, échec volontaire',
      );
    }
    const suivis = liste.split(/\r?\n/).filter(Boolean);
    const interdits = suivis.filter(
      (p) =>
        p.startsWith('donnees/') ||
        p.startsWith('SIRAS_ANNEXE/') ||
        /(^|\/)SIRAS_base/.test(p) ||
        /(^|\/)SIRAS_ADRESSE\.txt$/.test(p),
    );
    expect(interdits).toEqual([]);
  });
});
