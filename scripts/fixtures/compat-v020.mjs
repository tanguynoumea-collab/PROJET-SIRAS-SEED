// Compatibilité des exports avec la v0.2.0 (phase 8, D-04). Le code du tag v0.2.0 tourne dans un
// worktree temporaire, hors du dépôt, avec ses propres dépendances.
//
// Usage : node scripts/fixtures/compat-v020.mjs generer
//         node scripts/fixtures/compat-v020.mjs verifier <export.xlsx>
//
// generer  : fait signer la mini-base DU TAG par le code du tag et la fige dans
//            tests/fixtures/v2/export-v0.2.0.xlsx.
// verifier : fait contrôler un export (par exemple d'aujourd'hui) par le code de la v0.2.0.
//
// La fixture ne doit JAMAIS être régénérée avec le code courant : elle prouve que les exports déjà
// signés par la v0.2.0 restent acceptés.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ETIQUETTE = 'v0.2.0';
const FIXTURE = join(racine, 'tests/fixtures/v2/export-v0.2.0.xlsx');

const [mode, fichier] = process.argv.slice(2);
if (!(mode === 'generer' || (mode === 'verifier' && fichier !== undefined))) {
  console.error('Usage : node scripts/fixtures/compat-v020.mjs generer | verifier <export.xlsx>');
  process.exit(2);
}

/** Lance git sans shell ; lève si la commande échoue. */
function git(...args) {
  const r = spawnSync('git', args, { cwd: racine, encoding: 'utf8' });
  if (r.status !== 0)
    throw new Error(`git ${args.join(' ')} : ${r.stderr || r.error?.message || 'échec'}`);
}

/** npm et npx sont des .cmd sous Windows : ligne de commande passée au shell. */
function shell(ligne, cwd, env = {}) {
  return spawnSync(ligne, {
    shell: true,
    cwd,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
}

function exiger(r, quoi) {
  if (r.status !== 0) {
    throw new Error(`${quoi} a échoué :\n${r.stdout ?? ''}${r.stderr ?? ''}`);
  }
}

function generer(depot) {
  const r = shell('npx tsx scripts/recette/produire-export-signe.ts', depot, {
    SIRAS_BASE: 'tests/fixtures/v2/mini-v2.xlsx',
  });
  exiger(r, 'La production de l’export signé');
  const empreinte = /^EMPREINTE: [0-9a-f]{64}$/m.exec(r.stdout);
  if (empreinte === null) throw new Error(`Empreinte absente de la sortie :\n${r.stdout}`);
  copyFileSync(join(depot, 'donnees/prepare/recette-signature/export-signe.xlsx'), FIXTURE);
  console.log(empreinte[0]);
  return 0;
}

function verifier(depot) {
  const absolu = resolve(fichier);
  const r = shell(`npx tsx scripts/recette/verifier-export.ts "${absolu}"`, depot);
  if (r.status === 0) {
    console.log('v0.2.0 : export accepté');
    return 0;
  }
  // Un refus imprime un JSON avec son code ; toute autre sortie est une panne du script.
  const code = /"code":\s*"([a-z_]+)"/.exec(r.stdout ?? '');
  if (code === null) exiger(r, 'Le contrôle de l’export');
  console.log(`v0.2.0 : export refusé (${code[1]})`);
  return 1;
}

/** Nettoyage : un échec s'affiche mais ne change pas le code de sortie. */
function nettoyer(dossier, depot) {
  const etapes = [
    () => git('worktree', 'remove', '--force', depot),
    () => rmSync(dossier, { recursive: true, force: true }),
    () => git('worktree', 'prune'),
  ];
  for (const etape of etapes) {
    try {
      etape();
    } catch (e) {
      console.error(`Nettoyage : ${e.message}`);
    }
  }
}

const dossier = mkdtempSync(join(tmpdir(), 'siras-v020-'));
const depot = join(dossier, 'depot');
try {
  git('worktree', 'add', '--detach', depot, ETIQUETTE);
  // Dépendances propres au worktree, sans lien vers le node_modules du dépôt.
  exiger(shell('npm ci --no-audit --no-fund', depot), 'npm ci');
  process.exitCode = mode === 'generer' ? generer(depot) : verifier(depot);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  nettoyer(dossier, depot);
}
