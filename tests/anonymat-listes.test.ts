// Garde D-07 (04.3), rendue locale en 04.4 (DS-07-N1) : lit donnees/garde/empreintes-listes.json
// (ou le chemin de SIRAS_GARDE_EMPREINTES). Absente : contrôle sauté de façon visible.
// Présente : contrôle complet, git obligatoire.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { chercherEmpreintes, schemaFichierEmpreintes } from '../scripts/recette/empreintes';
import { MESSAGE_GARDE_ABSENTE, cheminGarde, gardePresente } from '../scripts/recette/garde-locale';

const racine = resolve(__dirname, '..');
const chemin = cheminGarde(racine);
const presente = gardePresente(chemin);

if (!presente) console.warn('[anonymat-listes] ' + MESSAGE_GARDE_ABSENTE);

const EXTENSIONS_TEXTE =
  /\.(md|ts|tsx|js|mjs|cjs|json|jsonl|css|html|txt|ps1|ya?ml|log)$|(^|\/)\.gitignore$/;

describe('garde d’anonymat des listes (D-07)', () => {
  it.skipIf(!presente)(
    'aucun fichier suivi ne porte une valeur réelle des listes',
    () => {
      const f = schemaFichierEmpreintes.parse(JSON.parse(readFileSync(chemin, 'utf8')));
      expect(f.empreintes.length).toBeGreaterThan(0);
      let liste: string;
      try {
        liste = execFileSync('git', ['ls-files', '-z'], {
          cwd: racine,
          encoding: 'utf8',
          maxBuffer: 64 * 1024 * 1024,
        });
      } catch {
        throw new Error(
          'garde locale présente mais git indisponible : contrôle impossible, échec volontaire',
        );
      }
      const fichiers = liste
        .split('\0')
        .filter((c) => c && EXTENSIONS_TEXTE.test(c))
        .flatMap((c) => {
          try {
            return [{ chemin: c, texte: readFileSync(join(racine, c), 'utf8') }];
          } catch {
            return []; // fichier supprimé dans l'arbre de travail
          }
        });
      const trouves = chercherEmpreintes(fichiers, f).map((t) => `${t.chemin}:${t.ligne}`);
      expect(trouves).toEqual([]);
    },
    120000,
  );

  if (!presente) it.skip(MESSAGE_GARDE_ABSENTE, () => {});
});
