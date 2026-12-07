// Produit le fichier unique à transmettre à l'utilisatrice : la base préparée, signée.
// Usage : npx tsx scripts/base/preparer-transmission.ts [source.xlsx]
// Sortie : donnees/prepare/transmission/SIRAS_base_AAAAMMJJ.xlsx (hors git : donnees/).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { sha256Hex } from '../../src/domaine/base/empreinte';
import { preparerExport, validerExportSiras } from '../../src/domaine/base/signature';

const SOURCE_DEFAUT = 'donnees/prepare/Stock_graines_base_v1.xlsx';

function nomTransmission(maintenant: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `SIRAS_base_${maintenant.getFullYear()}${p(maintenant.getMonth() + 1)}${p(maintenant.getDate())}.xlsx`;
}

async function principal(): Promise<void> {
  const source = resolve(process.argv[2] ?? SOURCE_DEFAUT);
  const maintenant = new Date();
  const dossier = resolve('donnees/prepare/transmission');
  const sortie = resolve(dossier, nomTransmission(maintenant));
  const rel = relative(resolve('donnees'), sortie);
  if (rel.startsWith('..') || rel.split(sep)[0] === '') {
    console.error('Sortie refusée : le fichier doit rester sous donnees/.');
    process.exit(2);
  }
  const { octets } = await preparerExport(new Uint8Array(readFileSync(source)), maintenant);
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
  console.log(
    "À envoyer à l'utilisatrice par mail ou clé USB. Ne jamais le committer ni le déposer dans le dépôt.",
  );
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
