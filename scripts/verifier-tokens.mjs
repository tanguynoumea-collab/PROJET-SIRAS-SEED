// Garde des tokens : les couleurs ne vivent que dans src/ui/theme/tokens.css.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(racine, 'src');
const AUTORISE = 'src/ui/theme/tokens.css';
const EXCLUS = ['src/types/claude/'];
const MOTIF = /#[0-9A-Fa-f]{3,8}\b|rgb\(|hsl\(/;

function lister(dossier) {
  const fichiers = [];
  for (const entree of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) fichiers.push(...lister(chemin));
    else fichiers.push(chemin);
  }
  return fichiers;
}

if (!existsSync(src)) {
  console.error('src/ introuvable.');
  process.exit(1);
}

const erreurs = [];
for (const fichier of lister(src)) {
  if (!/\.(ts|tsx|css)$/.test(fichier)) continue;
  const rel = 'src/' + fichier.slice(src.length + 1).replaceAll('\\', '/');
  if (rel === AUTORISE || EXCLUS.some((p) => rel.startsWith(p))) continue;
  const lignes = readFileSync(fichier, 'utf8').split(/\r?\n/);
  lignes.forEach((ligne, i) => {
    if (MOTIF.test(ligne))
      erreurs.push(`${rel}:${i + 1} : couleur en dur (utiliser une variable de tokens.css)`);
  });
}

if (erreurs.length > 0) {
  console.error('Couleurs en dur hors tokens.css :');
  for (const e of erreurs) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('Tokens : aucune couleur en dur hors src/ui/theme/tokens.css');
