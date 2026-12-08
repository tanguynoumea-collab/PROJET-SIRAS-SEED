// Garde D-07 (phase 04.3) : aucun fichier suivi ne porte une valeur réelle des listes ou des lots.
// Ne lit que tests/empreintes-listes.json (sha256) : fonctionne sans le dossier de données de l'utilisatrice.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { chercherEmpreintes, schemaFichierEmpreintes } from '../scripts/recette/empreintes';

const racine = resolve(__dirname, '..');

const EXTENSIONS_TEXTE =
  /\.(md|ts|tsx|js|mjs|cjs|json|jsonl|css|html|txt|ps1|ya?ml|log)$|(^|\/)\.gitignore$/;

describe('garde d’anonymat des listes (D-07)', () => {
  it('aucun fichier suivi ne porte une valeur réelle des listes', () => {
    const f = schemaFichierEmpreintes.parse(
      JSON.parse(readFileSync(join(racine, 'tests', 'empreintes-listes.json'), 'utf8')),
    );
    expect(f.empreintes.length).toBeGreaterThan(0);
    let liste: string;
    try {
      liste = execFileSync('git', ['ls-files', '-z'], {
        cwd: racine,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      });
    } catch {
      return; // git absent ou pas un dépôt : rien à contrôler
    }
    const fichiers = liste
      .split('\0')
      .filter((c) => c && EXTENSIONS_TEXTE.test(c))
      .flatMap((chemin) => {
        try {
          return [{ chemin, texte: readFileSync(join(racine, chemin), 'utf8') }];
        } catch {
          return []; // fichier supprimé dans l'arbre de travail
        }
      });
    const trouves = chercherEmpreintes(fichiers, f).map((t) => `${t.chemin}:${t.ligne}`);
    expect(trouves).toEqual([]);
  }, 120000);
});
