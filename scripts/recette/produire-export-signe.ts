// Produit un export signé de la base préparée pour la preuve COM (hors git : donnees/).
// Usage : npx tsx scripts/recette/produire-export-signe.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { preparerExport, validerExportSiras } from '../../src/domaine/base/signature';

const BASE = process.env['SIRAS_BASE'] ?? 'donnees/prepare/Stock_graines_base_v1.xlsx';
const DOSSIER = 'donnees/prepare/recette-signature';

async function principal(): Promise<void> {
  const { octets } = await preparerExport(new Uint8Array(readFileSync(BASE)), new Date());
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(`${DOSSIER}/export-signe.xlsx`, octets);
  const r = await validerExportSiras(octets);
  if (!r.ok) throw new Error(r.message);
  console.log(`EMPREINTE: ${r.resume.empreinte}`);
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
