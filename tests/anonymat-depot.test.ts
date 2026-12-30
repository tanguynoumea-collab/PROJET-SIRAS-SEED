// Garde D-11 (phase 04.1) : aucun fichier suivi ne porte le prénom ni le nom de la cliente, ni dans
// son texte, ni dans son chemin (SEC-201).
// Les formes interdites sont données par empreinte sha256 de leur forme normalisée : le nom n'est jamais écrit ici.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const racine = resolve(__dirname, '..');

/** Empreintes (sha256) des formes normalisées interdites : un mot, ou deux mots joints par une espace. */
const EMPREINTES_INTERDITES: ReadonlySet<string> = new Set([
  'e5d503d4582229c4c9abe250e49654765c885eb49bb49df7f1861bb79fc7346e',
  '58b922f7ebc0e6226be3616521e16012f33c78fc830ab2743f980aac71142892',
]);

/**
 * Chemins dispensés du contrôle, avec la raison. Vide : `.arthemis/state.json` et `.arthemis/events.jsonl`
 * sont couverts (le journal append-only ne contient pas le nom ; s'il le recevait un jour, le test le dirait).
 */
const EXCEPTIONS: ReadonlyMap<string, string> = new Map();

const EXTENSIONS_TEXTE =
  /\.(md|ts|tsx|js|mjs|cjs|json|jsonl|css|html|txt|ps1|ya?ml|log)$|(^|\/)\.gitignore$/;

function sha256(texte: string): string {
  return createHash('sha256').update(texte).digest('hex');
}

function mots(texte: string): string[] {
  return texte
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Vrai si un mot, ou une paire de mots consécutifs, a une empreinte interdite. */
function contientInterdit(texte: string, empreintes: ReadonlySet<string>): boolean {
  const memo = new Map<string, boolean>();
  const interdit = (forme: string): boolean => {
    let r = memo.get(forme);
    if (r === undefined) {
      r = empreintes.has(sha256(forme));
      memo.set(forme, r);
    }
    return r;
  };
  const m = mots(texte);
  for (let i = 0; i < m.length; i++) {
    if (interdit(m[i]!)) return true;
    if (i + 1 < m.length && interdit(`${m[i]} ${m[i + 1]}`)) return true;
  }
  return false;
}

export function fichiersFautifs(
  fichiers: readonly { chemin: string; texte: string }[],
  empreintes: ReadonlySet<string>,
): string[] {
  return fichiers.filter((f) => contientInterdit(f.texte, empreintes)).map((f) => f.chemin);
}

/**
 * Dossiers des fichiers dont le chemin est interdit, quel que soit leur type. Jamais le chemin
 * lui-même : la sortie d'un test finit parfois dans un rapport.
 */
export function dossiersDeCheminsFautifs(
  chemins: readonly string[],
  empreintes: ReadonlySet<string>,
): string[] {
  return chemins
    .filter((c) => contientInterdit(c, empreintes))
    .map((c) => {
      let dossier = posix.dirname(c);
      while (contientInterdit(dossier, empreintes)) dossier = posix.dirname(dossier);
      return dossier;
    });
}

/** Chemins suivis par git ; `null` hors d'un dépôt git : rien à contrôler. */
function cheminsSuivis(): string[] | null {
  try {
    return execFileSync('git', ['ls-files', '-z'], {
      cwd: racine,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
      .split('\0')
      .filter(Boolean);
  } catch {
    if (!existsSync(join(racine, '.git'))) return null;
    throw new Error(
      "garde d'anonymat du dépôt présente mais git indisponible : contrôle impossible, échec volontaire",
    );
  }
}

describe("garde d'anonymat (D-11)", () => {
  it('détecte les formes interdites sans fausse alerte', () => {
    const e = new Set([sha256('exemple')]);
    const f = (texte: string) => fichiersFautifs([{ chemin: 'x', texte }], e).length === 1;
    expect(f('Exemple')).toBe(true);
    expect(f('EXEMPLE_x.md')).toBe(true);
    expect(f('Éxemple')).toBe(true);
    expect(f('contre-exemple')).toBe(true);
    expect(f('exemples')).toBe(false);
    const n = new Set([sha256('jean marc')]);
    const g = (texte: string) => fichiersFautifs([{ chemin: 'x', texte }], n).length === 1;
    expect(g('Jean-Marc')).toBe(true);
    expect(g('jean marc')).toBe(true);
    expect(g('Jean seul')).toBe(false);
  });

  it('aucun fichier suivi ne porte le prénom ni le nom de la cliente', () => {
    const suivis = cheminsSuivis();
    if (suivis === null) return;
    const chemins = suivis.filter((c) => EXTENSIONS_TEXTE.test(c) && !EXCEPTIONS.has(c));
    const fichiers = chemins.flatMap((chemin) => {
      try {
        return [{ chemin, texte: readFileSync(join(racine, chemin), 'utf8') }];
      } catch {
        return []; // fichier supprimé dans l'arbre de travail
      }
    });
    expect(fichiersFautifs(fichiers, EMPREINTES_INTERDITES)).toEqual([]);
  });

  it('signale un chemin interdit, texte ou non, sans donner le nom du fichier', () => {
    const e = new Set([sha256('exemple')]);
    expect(
      dossiersDeCheminsFautifs(
        [
          'dossier/Fiche-Exemple.xlsx',
          'dossier/Fiche-propre.xlsx',
          'a/exemple/b.png',
          'exemple.md',
        ],
        e,
      ),
    ).toEqual(['dossier', 'a', '.']);
  });

  it('aucun chemin suivi ne porte le prénom ni le nom de la cliente (SEC-201)', () => {
    expect(
      dossiersDeCheminsFautifs(cheminsSuivis() ?? [], EMPREINTES_INTERDITES),
      'un nom de fichier suivi par git est interdit : son dossier est donné, pas son nom',
    ).toEqual([]);
  });
});
