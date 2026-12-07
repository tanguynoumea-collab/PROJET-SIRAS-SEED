// Contrôle avant commit d'un rapport de recette : aucune valeur des listes ni de la base de l'utilisatrice.
// Usage : npx tsx scripts/recette/verifier-anonymat.ts "<rapport.md>" "<classeur source>"
// Sortie : le NOMBRE de valeurs trouvées et leurs numéros de ligne (jamais les valeurs) ; code 0 si aucune, 1 sinon.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lireClasseur } from '../../src/domaine/xlsx/lecture';
import { chercherValeursSensibles } from './anonymat';

async function principal(): Promise<void> {
  const [rapport, source] = [process.argv[2], process.argv[3]];
  if (rapport === undefined || source === undefined) {
    console.error(
      'Usage : npx tsx scripts/recette/verifier-anonymat.ts "<rapport.md>" "<classeur>"',
    );
    process.exit(2);
  }
  if (!existsSync(resolve(rapport)) || !existsSync(resolve(source))) {
    console.error('Rapport ou classeur source introuvable : contrôle impossible.');
    process.exit(2);
  }
  const classeur = await lireClasseur(new Uint8Array(readFileSync(resolve(source))));
  const valeurs: string[] = [
    ...classeur.listes.especes.map((e) => e.nomLatin),
    ...classeur.listes.sites,
    ...classeur.listes.clients,
    ...classeur.listes.collecteurs,
  ];
  for (const lot of classeur.lots) {
    for (const v of [lot.espece, lot.lieuCollecte, lot.client, lot.collecteur]) {
      if (v !== null) valeurs.push(v);
    }
  }
  const r = chercherValeursSensibles(readFileSync(resolve(rapport), 'utf8'), valeurs);
  console.log(
    JSON.stringify({ valeursTrouvees: r.nombre, lignesDuRapport: r.lignes, ok: r.nombre === 0 }),
  );
  process.exit(r.nombre === 0 ? 0 : 1);
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(2);
});
