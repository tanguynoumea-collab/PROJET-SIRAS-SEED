// Fige un export signé avec l'empreinte des espèces (D-26), à partir d'une base entièrement fictive.
// Lancé une seule fois : npx tsx scripts/fixtures/figer-export-especes.ts
// La fixture ne se régénère jamais : l'écriture échoue si le fichier existe.
import { writeFileSync } from 'node:fs';
import { preparerExport } from '../../src/domaine/base/signature';
import { baseSyntheseV2 } from '../../tests/fixtures/baseSyntheseV2';
import { CHEMIN_EXPORT_ESPECES } from '../../tests/fixtures/chemins';

async function figer(): Promise<void> {
  const date = new Date('2026-12-30T00:00:00.000Z');
  const { octets } = await preparerExport(await baseSyntheseV2(), date);
  writeFileSync(CHEMIN_EXPORT_ESPECES, octets, { flag: 'wx' });
}

figer().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
