import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dossier = join(racine, 'spike', 'src', 'seed');
const TAILLE = 1048576;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

let x = 20261204;
let seed = '';
for (let i = 0; i < TAILLE; i++) {
  x = (1103515245 * x + 12345) % 2 ** 31;
  seed += ALPHABET[(x >>> 8) % 64];
}

const sha = createHash('sha256').update(seed, 'utf8').digest('hex');
mkdirSync(dossier, { recursive: true });
writeFileSync(join(dossier, 'seed-factice.txt'), seed, 'utf8');
writeFileSync(
  join(dossier, 'empreinte.ts'),
  `export const EMPREINTE_SEED = '${sha}';\nexport const TAILLE_SEED = ${TAILLE};\n`,
  'utf8',
);
console.log(`seed-factice.txt : ${TAILLE} caractères, sha256 ${sha}`);
