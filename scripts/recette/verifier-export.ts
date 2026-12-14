// Contrôle en ligne de commande d'un fichier exporté par SIRAS Seed (recette réelle).
// Usage : npx tsx scripts/recette/verifier-export.ts "<fichier.xlsx>"
// Sortie : un JSON ; code de sortie 0 si le fichier est un export valide, 1 sinon.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validerExportSiras } from '../../src/domaine/base/signature';

async function principal(): Promise<void> {
  const chemin = process.argv[2];
  if (chemin === undefined) {
    console.error('Usage : npx tsx scripts/recette/verifier-export.ts "<fichier.xlsx>"');
    process.exit(2);
  }
  const fichier = resolve(chemin);
  const octets = new Uint8Array(readFileSync(fichier));
  const r = await validerExportSiras(octets);
  if (r.ok) {
    console.log(
      JSON.stringify(
        {
          fichier,
          ok: true,
          code: null,
          lots: r.resume.lots,
          mouvements: r.resume.mouvements,
          exporteLe: r.resume.exporteLe,
          empreinte: r.resume.empreinte,
        },
        null,
        2,
      ),
    );
    process.exit(0);
  }
  console.log(
    JSON.stringify(
      {
        fichier,
        ok: false,
        code: r.code,
        message: r.message,
        lots: null,
        mouvements: null,
        exporteLe: null,
        empreinte: null,
      },
      null,
      2,
    ),
  );
  process.exit(1);
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
