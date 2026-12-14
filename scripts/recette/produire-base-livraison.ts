// Produit la base de recette synthétique, signée comme une base transmise, pour l'installation à blanc.
// Usage : npx tsx scripts/recette/produire-base-livraison.ts
// Source : tests/fixtures/v2/mini-v2.xlsx (synthétique, jamais la base de l'utilisatrice).
// Sortie : donnees/prepare/recette-livraison/SIRAS_base_RECETTE.xlsx (hors git : donnees/).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { sha256Hex } from '../../src/domaine/base/empreinte';
import { preparerExport, validerExportSiras } from '../../src/domaine/base/signature';
import { CHEMIN_MINI_V2 } from '../../tests/fixtures/chemins';

async function principal(): Promise<void> {
  const source = resolve(CHEMIN_MINI_V2);
  const dossier = resolve('donnees/prepare/recette-livraison');
  const sortie = resolve(dossier, 'SIRAS_base_RECETTE.xlsx');
  const rel = relative(resolve('donnees'), sortie);
  if (rel.startsWith('..') || rel.split(sep)[0] === '') {
    console.error('Sortie refusée : le fichier doit rester sous donnees/.');
    process.exit(2);
  }
  const { octets } = await preparerExport(new Uint8Array(readFileSync(source)), new Date());
  mkdirSync(dossier, { recursive: true });
  writeFileSync(sortie, octets);
  const relu = await validerExportSiras(new Uint8Array(readFileSync(sortie)));
  if (!relu.ok) {
    console.error(`Fichier produit invalide : ${relu.message}`);
    process.exit(1);
  }
  console.log(`FICHIER: ${sortie}`);
  console.log(`OCTETS: ${octets.length}`);
  console.log(`SHA256: ${await sha256Hex(octets)}`);
  console.log(`LOTS: ${relu.resume.lots}`);
  console.log(`MOUVEMENTS: ${relu.resume.mouvements}`);
  console.log(
    'Base de recette synthétique (mini-v2 du dépôt) : pour l’installation à blanc seulement. Ne jamais la committer.',
  );
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
