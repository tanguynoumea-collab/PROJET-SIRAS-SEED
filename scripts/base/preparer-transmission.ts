// Produit le fichier unique à transmettre à l'utilisatrice : la base v2 migrée, signée.
// Usage : npx tsx scripts/base/preparer-transmission.ts [source.xlsx]
// Sortie : donnees/prepare/transmission/SIRAS_base_AAAAMMJJ.xlsx (hors git : donnees/).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { sha256Hex } from '../../src/domaine/base/empreinte';
import { preparerExport, validerExportSiras } from '../../src/domaine/base/signature';
import { detecterFormat } from '../../src/domaine/xlsx/format';
import { ouvrirClasseur } from '../../src/domaine/xlsx/zip';

export const SOURCE_DEFAUT = 'donnees/migration/Stock_graines_v2.xlsx';

function nomTransmission(maintenant: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `SIRAS_base_${maintenant.getFullYear()}${p(maintenant.getMonth() + 1)}${p(maintenant.getDate())}.xlsx`;
}

export async function preparerTransmission(
  octets: Uint8Array,
  maintenant: Date,
): Promise<{ nom: string; octets: Uint8Array; sha256: string; lots: number; mouvements: number }> {
  const format = detecterFormat(await ouvrirClasseur(octets));
  if (format === 'v1') {
    throw new Error(
      "Cette base est au format 1 : passez-la d'abord par la migration (npx tsx scripts/migration/migrer.ts --source <base v1> --sortie <dossier de travail>).",
    );
  }
  if (format !== 'v2') throw new Error("Ce fichier n'est pas une base SIRAS au format 2.");
  const { octets: signe } = await preparerExport(octets, maintenant);
  const relu = await validerExportSiras(signe);
  if (!relu.ok) throw new Error(`Fichier produit invalide : ${relu.message}`);
  return {
    nom: nomTransmission(maintenant),
    octets: signe,
    sha256: await sha256Hex(signe),
    lots: relu.resume.lots,
    mouvements: relu.resume.mouvements,
  };
}

async function principal(): Promise<void> {
  const source = resolve(process.argv[2] ?? SOURCE_DEFAUT);
  const dossier = resolve('donnees/prepare/transmission');
  const resultat = await preparerTransmission(new Uint8Array(readFileSync(source)), new Date());
  const sortie = resolve(dossier, resultat.nom);
  const rel = relative(resolve('donnees'), sortie);
  if (rel.startsWith('..') || rel.split(sep)[0] === '') {
    console.error('Sortie refusée : le fichier doit rester sous donnees/.');
    process.exit(2);
  }
  mkdirSync(dossier, { recursive: true });
  writeFileSync(sortie, resultat.octets);
  console.log(`FICHIER: ${sortie}`);
  console.log(`OCTETS: ${resultat.octets.length}`);
  console.log(`SHA256: ${resultat.sha256}`);
  console.log(`LOTS: ${resultat.lots}`);
  console.log(`MOUVEMENTS: ${resultat.mouvements}`);
  console.log(
    "À envoyer à l'utilisatrice par mail ou clé USB. Ne jamais le committer ni le déposer dans le dépôt.",
  );
}

if (
  process.argv[1] !== undefined &&
  /preparer-transmission\.ts$/.test(process.argv[1].replace(/\\/g, '/'))
) {
  principal().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
