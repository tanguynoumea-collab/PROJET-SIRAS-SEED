// Prépare spike/A_PUBLIER.json : file_path, files et manifeste de chaque artifact à publier.
// Idempotent. Ne publie rien : l'orchestrateur passe le fichier à l'outil Artifact.
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAX_FICHIERS = 255;

function lister(dossier) {
  const sortie = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) sortie.push(...lister(chemin));
    else sortie.push(chemin);
  }
  return sortie.sort();
}

function lireJson(chemin) {
  const texte = readFileSync(chemin, 'utf8');
  return JSON.parse(texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte);
}

function bloc(dossier, manifeste, consigne) {
  const dir = resolve(racine, dossier);
  const index = join(dir, 'index.html');
  if (!existsSync(index)) throw new Error(`index.html absent dans ${dossier}`);
  const tous = lister(dir);
  if (tous.some((f) => f.endsWith('.map'))) throw new Error(`fichier .map dans ${dossier}`);
  const files = tous.filter((f) => f !== index);
  if (files.length > MAX_FICHIERS)
    throw new Error(`${dossier} : ${files.length} fichiers > ${MAX_FICHIERS}`);
  return { file_path: index, files, capabilities: lireJson(manifeste), consigne };
}

try {
  const spikeCaps = join(racine, 'spike', 'capabilities.json');
  const appCaps = join(racine, 'capabilities.json');
  const sortie = {
    genereLe: new Date().toISOString(),
    spike_v1: bloc(
      'spike/dist-v1',
      spikeCaps,
      'Première publication du spike : nouvel artifact privé.',
    ),
    spike_v2: bloc(
      'spike/dist-v2',
      spikeCaps,
      'Mise à jour du MÊME artifact que spike_v1 (même URL), pour S5.',
    ),
    app: bloc(
      'dist',
      appCaps,
      "Nouvel artifact privé : l'app SIRAS Graines (shell et état des capacités).",
    ),
  };
  writeFileSync(
    join(racine, 'spike', 'A_PUBLIER.json'),
    JSON.stringify(sortie, null, 2) + '\n',
    'utf8',
  );
  console.log('spike/A_PUBLIER.json écrit');
  for (const k of ['spike_v1', 'spike_v2', 'app'])
    console.log(k, sortie[k].files.length, 'fichiers');
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
