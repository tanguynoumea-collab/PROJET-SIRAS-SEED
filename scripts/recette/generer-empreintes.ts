// Génère tests/empreintes-listes.json : sha256 des valeurs normalisées des listes et des lots.
// Lancé à la main, en local, sur donnees/ ; seul le fichier d'empreintes est suivi (04.3 D-07).
// Usage : npx tsx scripts/recette/generer-empreintes.ts "<classeur>" ["<classeur>"...]
// Sortie : des nombres uniquement, jamais une valeur.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lireClasseur } from '../../src/domaine/xlsx/lecture';
import { CHEMIN_MINI } from '../../tests/fixtures/chemins';
import { valeursSensibles } from './anonymat';
import { formeDeValeur, schemaFichierEmpreintes, sha256 } from './empreintes';

/** Mots courants du dépôt, déjà publics : jamais gardés par empreinte. */
const MOTS_COURANTS: readonly string[] = ['interne', 'inconnue', 'inconnu'];

const SORTIE = resolve('tests/empreintes-listes.json');

async function formesDe(chemin: string): Promise<Set<string>> {
  const c = await lireClasseur(new Uint8Array(readFileSync(resolve(chemin))));
  const formes = new Set<string>();
  for (const v of valeursSensibles(c)) {
    const f = formeDeValeur(v);
    if (f !== null) formes.add(f);
  }
  return formes;
}

async function principal(): Promise<void> {
  const classeurs = process.argv.slice(2);
  if (classeurs.length === 0 || classeurs.some((c) => !existsSync(resolve(c)))) {
    console.error(
      'Usage : npx tsx scripts/recette/generer-empreintes.ts "<classeur>" ["<classeur>"...]',
    );
    process.exit(2);
  }
  const toutes = new Set<string>();
  for (const c of classeurs) for (const f of await formesDe(c)) toutes.add(f);
  const publiques = await formesDe(CHEMIN_MINI);

  let ecarteesCourants = 0;
  let ecarteesMini = 0;
  const empreintes: string[] = [];
  for (const forme of toutes) {
    if (MOTS_COURANTS.includes(forme)) {
      ecarteesCourants++;
    } else if (publiques.has(forme)) {
      ecarteesMini++;
    } else {
      empreintes.push(sha256(forme));
    }
  }
  const existant = existsSync(SORTIE)
    ? schemaFichierEmpreintes.parse(JSON.parse(readFileSync(SORTIE, 'utf8')))
    : null;
  const objet = {
    version: 1,
    longueurMin: 6,
    empreintes: [...new Set(empreintes)].sort(),
    exceptions: existant?.exceptions ?? [],
  };
  writeFileSync(SORTIE, JSON.stringify(objet, null, 2) + '\n', 'utf8');
  console.log(
    JSON.stringify({
      empreintes: objet.empreintes.length,
      ecarteesMotsCourants: ecarteesCourants,
      ecarteesMiniClasseur: ecarteesMini,
    }),
  );
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(2);
});
