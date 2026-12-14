// npm run verifier-publication : pré-vol de clôture et de publication (07.2 D-05), hors npm test et hors gate.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  calculerEmpreinte,
  lireEntreesBuild,
  verdictPublication,
} from './empreinte-publication.mjs';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const chemin = join(racine, 'publication', 'A_PUBLIER.json');

function lireManifeste() {
  try {
    if (!existsSync(chemin)) return null;
    const texte = readFileSync(chemin, 'utf8');
    return JSON.parse(texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte);
  } catch {
    return null;
  }
}

try {
  const manifeste = lireManifeste();
  if (manifeste === null) {
    console.error(
      'publication/A_PUBLIER.json est introuvable ou illisible : relancez npm run publication.',
    );
    process.exit(1);
  }
  const verdict = verdictPublication(manifeste, calculerEmpreinte(lireEntreesBuild(racine)));
  if (verdict.ok) console.log(verdict.message);
  else {
    console.error(verdict.message);
    process.exit(1);
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
