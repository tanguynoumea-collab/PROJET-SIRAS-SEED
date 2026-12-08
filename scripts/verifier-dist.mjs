// Garde de build (PLAT-04, D-19) : dist/ ne doit contenir ni factice, ni sourcemap, ni ressource externe.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(racine, 'dist');

const MOTIFS_FACTICE = [
  'SIRAS_FACTICE_7f3a',
  'creerClaudeFactice',
  'adaptateur factice actif',
  'installerFactice',
];
const MOTIFS_MIGRATION = ['SIRAS_MIGRATION_V2_c41e'];
const MOTIFS_EXTERNES = [/<script[^>]*\ssrc=["']https?:\/\//i, /<link[^>]*\shref=["']https?:\/\//i];

function lister(dossier) {
  const fichiers = [];
  for (const entree of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) fichiers.push(...lister(chemin));
    else fichiers.push(chemin);
  }
  return fichiers;
}

if (!existsSync(dist)) {
  console.error('dist/ introuvable : lancer vite build avant la garde.');
  process.exit(1);
}

const erreurs = [];
for (const fichier of lister(dist)) {
  const nom = fichier.slice(dist.length + 1).replaceAll('\\', '/');
  if (nom.endsWith('.xlsx'))
    erreurs.push(`${nom} : classeur interdit (la base de l'utilisatrice ne voyage pas dans dist/)`);
  if (nom.startsWith('base/')) erreurs.push(`${nom} : dossier base/ interdit dans dist/`);
  if (fichier.endsWith('.map')) erreurs.push(`${nom} : sourcemap interdite (confidentialité)`);
  const contenu = readFileSync(fichier, 'utf8');
  if (/[A-Za-z0-9+/]{100000,}/.test(contenu))
    erreurs.push(`${nom} : suite base64 de 100 000 caractères ou plus (base embarquée ?)`);
  for (const motif of MOTIFS_FACTICE) {
    if (contenu.includes(motif)) erreurs.push(`${nom} : contient le factice (motif « ${motif} »)`);
  }
  for (const motif of MOTIFS_MIGRATION) {
    if (contenu.includes(motif)) {
      erreurs.push(
        `${nom} : contient le code de migration (motif « ${motif} ») : src/domaine/migration ne doit jamais entrer dans l'app`,
      );
    }
  }
  if (fichier.endsWith('.html')) {
    for (const motif of MOTIFS_EXTERNES) {
      if (motif.test(contenu)) erreurs.push(`${nom} : ressource externe http(s) (réseau bloqué)`);
    }
  }
}

if (erreurs.length > 0) {
  console.error('dist/ refusé :');
  for (const e of erreurs) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('dist/ propre : aucun factice, aucune sourcemap, aucune ressource externe');
