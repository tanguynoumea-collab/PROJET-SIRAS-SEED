// Contrôle d'un classeur v2 déjà construit, sans reconstruire.
// Usage : npx tsx scripts/migration/controler-v2.ts --source <v1.xlsx> --plan <plan.json> --classeur <v2.xlsx> --sortie <dossier>
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { condensatPlan } from '../../src/domaine/migration/plan';
import { schemaPlanV2 } from '../../src/domaine/migration/planV2';
import { afficherResume, executerControle, verifierSortieAutorisee } from './commun';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function argument(nom: string, defaut: string): string {
  const i = process.argv.indexOf(nom);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  return v ?? defaut;
}

const source = resolve(argument('--source', 'donnees/prepare/Stock_graines_base_v1.xlsx'));
const cheminPlan = resolve(argument('--plan', 'donnees/migration/plan.json'));
const classeur = resolve(argument('--classeur', 'donnees/migration/Stock_graines_v2.xlsx'));
const dossier = resolve(argument('--sortie', 'donnees/migration'));

try {
  verifierSortieAutorisee(racine, dossier);
} catch (e) {
  console.error(`Refus : ${e instanceof Error ? e.message : String(e)}`);
  process.exit(2);
}
for (const [nom, chemin] of [
  ['source', source],
  ['plan', cheminPlan],
  ['classeur', classeur],
] as const) {
  if (!existsSync(chemin)) {
    console.error(`Refus : ${nom} introuvable : ${chemin}`);
    process.exit(2);
  }
}

const texte = readFileSync(cheminPlan, 'utf8');
const plan = schemaPlanV2.parse(JSON.parse(texte));
const condensat = condensatPlan(texte);
const { rapport, empreinte } = await executerControle({
  source,
  plan,
  classeur,
  dossier,
  condensat,
});
afficherResume(rapport, condensat, empreinte);
process.exit(rapport.verdict.ok ? 0 : 1);
