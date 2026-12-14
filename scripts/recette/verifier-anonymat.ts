// Contrôle avant commit d'un rapport de recette : aucune valeur des listes ni de la base de l'utilisatrice.
// Usage : npx tsx scripts/recette/verifier-anonymat.ts "<rapport.md>" "<classeur source>"
//     ou : npx tsx scripts/recette/verifier-anonymat.ts --tous-les-md "<classeur source>"
// Sortie : le NOMBRE de valeurs trouvées et leurs numéros de ligne (jamais les valeurs) ; code 0 si aucune, 1 sinon.
// Le mode --tous-les-md contrôle chaque .md suivi par git et imprime une ligne JSON par fichier touché.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';
import { chercherValeursSensibles, valeursSensibles } from './anonymat';

const USAGE =
  'Usage : npx tsx scripts/recette/verifier-anonymat.ts ("<rapport.md>" | --tous-les-md) "<classeur>"';

async function principal(): Promise<void> {
  const [a, b] = [process.argv[2], process.argv[3]];
  const tous = a === '--tous-les-md';
  const source = b;
  if (a === undefined || source === undefined) {
    console.error(USAGE);
    process.exit(2);
  }
  if ((!tous && !existsSync(resolve(a))) || !existsSync(resolve(source))) {
    console.error('Rapport ou classeur source introuvable : contrôle impossible.');
    process.exit(2);
  }
  const classeur = await lireClasseur(new Uint8Array(readFileSync(resolve(source))));
  const valeurs = valeursSensibles(classeur);

  if (!tous) {
    const r = chercherValeursSensibles(readFileSync(resolve(a), 'utf8'), valeurs);
    console.log(
      JSON.stringify({ valeursTrouvees: r.nombre, lignesDuRapport: r.lignes, ok: r.nombre === 0 }),
    );
    process.exit(r.nombre === 0 ? 0 : 1);
  }

  const liste = execFileSync('git', ['ls-files', '-z', '--', '*.md'], { encoding: 'utf8' });
  let touches = 0;
  for (const fichier of liste.split('\0').filter(Boolean)) {
    if (!existsSync(resolve(fichier))) continue;
    const r = chercherValeursSensibles(readFileSync(resolve(fichier), 'utf8'), valeurs);
    if (r.nombre > 0) {
      touches++;
      console.log(JSON.stringify({ fichier, valeursTrouvees: r.nombre, lignes: r.lignes }));
    }
  }
  console.log(JSON.stringify({ fichiersTouches: touches, ok: touches === 0 }));
  process.exit(touches === 0 ? 0 : 1);
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(2);
});
