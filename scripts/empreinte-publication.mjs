// Empreinte des entrées du build de l'app (07.2 D-05) : relie publication/ aux sources.
// npm run publication l'écrit dans A_PUBLIER.json, npm run verifier-publication la recalcule.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const ENTREES_BUILD = Object.freeze({
  fichiers: [
    'capabilities.json',
    'index.html',
    'package-lock.json',
    'package.json',
    'scripts/dev/annexeDev.ts',
    'tsconfig.json',
    'vite.config.ts',
  ],
  dossiers: ['src', 'public'], // public/ facultatif
});

export const MESSAGE_PUBLICATION_A_JOUR =
  'publication/ est à jour : son empreinte correspond aux sources actuelles.';
export const MESSAGE_SANS_EMPREINTE =
  "publication/A_PUBLIER.json ne porte pas d'empreinte des sources : relancez npm run publication sur le commit à livrer.";
export const MESSAGE_PUBLICATION_PERIMEE =
  "publication/ n'a pas été construit depuis les sources actuelles : relancez npm run publication sur le commit à livrer.";

const sha256 = (donnees) => createHash('sha256').update(donnees).digest('hex');

/** Retire chaque 0x0D immédiatement suivi de 0x0A (CRLF devient LF). */
export function sansRetourChariot(octets) {
  const sortie = [];
  for (let i = 0; i < octets.length; i++) {
    if (octets[i] === 0x0d && octets[i + 1] === 0x0a) continue;
    sortie.push(octets[i]);
  }
  return Uint8Array.from(sortie);
}

/** Empreinte pure : ordre des fichiers et fins de ligne sans effet. */
export function calculerEmpreinte(fichiers) {
  const tries = [...fichiers].sort((a, b) =>
    a.chemin < b.chemin ? -1 : a.chemin > b.chemin ? 1 : 0,
  );
  let cumul = '';
  for (let i = 0; i < tries.length; i++) {
    const { chemin, contenu } = tries[i];
    if (i > 0 && tries[i - 1].chemin === chemin)
      throw new Error(`entrée du build en double : ${chemin}`);
    cumul += `${chemin}\n${sha256(sansRetourChariot(contenu))}\n`;
  }
  return { algorithme: 'sha256', valeur: sha256(cumul), fichiers: tries.length };
}

function parcourir(racine, relatif, sortie) {
  for (const nom of readdirSync(join(racine, relatif))) {
    const chemin = `${relatif}/${nom}`;
    if (statSync(join(racine, chemin)).isDirectory()) parcourir(racine, chemin, sortie);
    else if (!/\.test\.(ts|tsx)$/.test(nom)) {
      sortie.push({ chemin, contenu: new Uint8Array(readFileSync(join(racine, chemin))) });
    }
  }
}

/** Lit les entrées du build depuis le disque, triées par chemin. */
export function lireEntreesBuild(racine) {
  const sortie = [];
  for (const chemin of ENTREES_BUILD.fichiers) {
    if (!existsSync(join(racine, chemin))) throw new Error(`entrée du build absente : ${chemin}`);
    sortie.push({ chemin, contenu: new Uint8Array(readFileSync(join(racine, chemin))) });
  }
  for (const dossier of ENTREES_BUILD.dossiers) {
    if (existsSync(join(racine, dossier))) parcourir(racine, dossier, sortie);
  }
  return sortie.sort((a, b) => (a.chemin < b.chemin ? -1 : a.chemin > b.chemin ? 1 : 0));
}

/** Verdict pur : le manifeste porte-t-il l'empreinte des sources actuelles ? */
export function verdictPublication(manifeste, calculee) {
  const valeur =
    manifeste && typeof manifeste === 'object' ? manifeste.empreinte?.valeur : undefined;
  if (typeof valeur !== 'string' || valeur === '')
    return { ok: false, message: MESSAGE_SANS_EMPREINTE };
  if (valeur !== calculee.valeur) return { ok: false, message: MESSAGE_PUBLICATION_PERIMEE };
  return { ok: true, message: MESSAGE_PUBLICATION_A_JOUR };
}
