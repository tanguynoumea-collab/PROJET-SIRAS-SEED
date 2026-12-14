// npm run publication : build de l'app et du spike v1, copie dans publication/, écriture de publication/A_PUBLIER.json.
// Idempotent (publication/ vidé puis recopié, aucun horodatage). Ne publie rien : l'agent installateur
// passe le manifeste à l'outil Artifact (voir INSTALLATION.md). Option --sans-build : réutilise dist/ et spike/dist-v1.
// 07.2 D-05 : A_PUBLIER.json porte l'empreinte des entrées du build de l'app ; npm run verifier-publication la recalcule.
// --sans-build suppose dist/ construit depuis les sources actuelles : le pré-vol de clôture lance npm run publication sans option.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculerEmpreinte, lireEntreesBuild } from './empreinte-publication.mjs';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_FICHIERS = 255;
const rel = (chemin) => relative(racine, chemin).split(sep).join('/');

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
  return {
    file_path: rel(index),
    files: files.map(rel),
    capabilities: lireJson(manifeste),
    consigne,
  };
}

function lancer(commande) {
  const r = spawnSync(commande, { shell: true, stdio: 'inherit', cwd: racine });
  if (r.status !== 0) {
    console.error(`Échec de : ${commande}`);
    process.exit(1);
  }
}

try {
  if (!process.argv.includes('--sans-build')) {
    lancer('npm run build');
    lancer('npm run spike:build');
  }
  const publication = join(racine, 'publication');
  rmSync(publication, { recursive: true, force: true });
  mkdirSync(publication, { recursive: true });
  cpSync(join(racine, 'dist'), join(publication, 'app'), { recursive: true });
  cpSync(join(racine, 'spike', 'dist-v1'), join(publication, 'spike_v1'), { recursive: true });

  const sortie = {
    note: "Chemins relatifs à la racine du dossier téléchargé (PROJET-SIRAS-SEED-main ou PROJET-SIRAS-SEED). Ne rien compiler : publier tel quel avec l'outil Artifact, voir INSTALLATION.md.",
    app: bloc(
      'publication/app',
      join(racine, 'capabilities.json'),
      'Application SIRAS Seed. Première installation : nouvel artifact PRIVÉ. Mise à jour : republier sur la MÊME adresse.',
    ),
    spike_v1: bloc(
      'publication/spike_v1',
      join(racine, 'spike', 'capabilities.json'),
      'Test de publication S9 (données factices). Nouvel artifact PRIVÉ, puis cliquer « Lancer S1 à S4 ».',
    ),
    empreinte: calculerEmpreinte(lireEntreesBuild(racine)),
  };
  writeFileSync(
    join(publication, 'A_PUBLIER.json'),
    JSON.stringify(sortie, null, 2) + '\n',
    'utf8',
  );
  console.log('publication/A_PUBLIER.json écrit');
  for (const k of ['app', 'spike_v1']) console.log(k, sortie[k].files.length + 1, 'fichiers');
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
