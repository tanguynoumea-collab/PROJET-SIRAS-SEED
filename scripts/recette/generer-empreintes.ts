// Génère la garde d'anonymat LOCALE donnees/garde/empreintes-listes.json (sha256 des valeurs
// normalisées des listes et des lots). Ce fichier n'est jamais suivi (dépôt public, 04.4
// DS-07-N1) : il vit sur le poste de développement et sert au test
// tests/anonymat-listes.test.ts, sauté ailleurs. Régénérer après tout changement de base :
// npx tsx scripts/recette/generer-empreintes.ts "<classeur>" ["<classeur>"...].
// Sortie : des nombres uniquement, jamais une valeur.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';
import { CHEMIN_MINI } from '../../tests/fixtures/chemins';
import { valeursSensibles } from './anonymat';
import { formeDeValeur, schemaFichierEmpreintes, sha256 } from './empreintes';
import { ANCIEN_CHEMIN_RELATIF, cheminGarde } from './garde-locale';

/** Mots courants du dépôt, déjà publics : jamais gardés par empreinte. */
const MOTS_COURANTS: readonly string[] = ['interne', 'inconnue', 'inconnu'];

const SORTIE = cheminGarde(process.cwd());
const ANCIENNE = resolve(ANCIEN_CHEMIN_RELATIF);

function exceptionsDe(chemin: string) {
  return existsSync(chemin)
    ? schemaFichierEmpreintes.parse(JSON.parse(readFileSync(chemin, 'utf8'))).exceptions
    : [];
}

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
  const exAncien = exceptionsDe(ANCIENNE);
  const exLocal = exceptionsDe(SORTIE);
  const vues = new Set<string>();
  const exceptions = [...exAncien, ...exLocal].filter((x) => {
    const cle = JSON.stringify([x.empreinte, x.chemins ?? null]);
    if (vues.has(cle)) return false;
    vues.add(cle);
    return true;
  });
  const objet = {
    version: 1,
    longueurMin: 6,
    empreintes: [...new Set(empreintes)].sort(),
    exceptions,
  };
  mkdirSync(dirname(SORTIE), { recursive: true });
  writeFileSync(SORTIE, JSON.stringify(objet, null, 2) + '\n', 'utf8');
  console.log(
    JSON.stringify({
      empreintes: objet.empreintes.length,
      exceptions: exceptions.length,
      exceptionsAncienFichier: exAncien.length,
      exceptionsFichierLocal: exLocal.length,
      ecarteesMotsCourants: ecarteesCourants,
      ecarteesMiniClasseur: ecarteesMini,
    }),
  );
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(2);
});
