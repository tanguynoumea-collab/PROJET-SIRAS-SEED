import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function lister(dossier, prefixe = '') {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory()
      ? lister(chemin, `${prefixe}${nom}/`)
      : [`${prefixe}${nom}`];
  });
}

function lancer(commande, args, env = {}) {
  const r = spawnSync(commande, args, {
    shell: true,
    stdio: 'inherit',
    cwd: racine,
    env: { ...process.env, ...env },
  });
  return r.status ?? 1;
}

if (lancer('node', ['scripts/spike/generer-seed.mjs']) !== 0) process.exit(1);

for (const [version, nom] of [
  ['1', 'dist-v1'],
  ['2', 'dist-v2'],
]) {
  const sortie = join(racine, 'spike', nom);
  const code = lancer('npx', ['vite', 'build', '--config', 'vite.spike.config.ts'], {
    SPIKE_VERSION: version,
    SPIKE_OUT: sortie,
  });
  if (code !== 0) {
    console.error(`Build ${nom} en échec`);
    process.exit(1);
  }
  console.log(`\n${nom} :`);
  for (const f of lister(sortie)) console.log(`  ${f}`);
}
