// Contrôle en ligne de commande d'un fichier exporté par SIRAS Seed (recette réelle).
// Usage : npx tsx scripts/recette/verifier-export.ts "<fichier.xlsx>" [--depuis <ligne>] [--sorties-depuis <ligne>]
// --sorties-depuis : ajoute `sortiesAjoutees` (lignes de TabSorties >= ligne, sans aucune valeur).
// --depuis : ajoute `lignesAjoutees` (lignes de TabStock >= ligne, sans aucune valeur de cellule).
// Sortie : un JSON ; code de sortie 0 si le fichier est un export valide, 1 sinon.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validerExportSiras } from '../../src/domaine/base/signature';
import { analyserLignesAjoutees } from './lignesAjoutees';
import { analyserSortiesAjoutees } from './sortiesAjoutees';

async function principal(): Promise<void> {
  const chemin = process.argv[2];
  if (chemin === undefined) {
    console.error('Usage : npx tsx scripts/recette/verifier-export.ts "<fichier.xlsx>"');
    process.exit(2);
  }
  const fichier = resolve(chemin);
  const octets = new Uint8Array(readFileSync(fichier));
  const i = process.argv.indexOf('--depuis');
  const depuis = i >= 0 ? Number(process.argv[i + 1]) : null;
  if (depuis !== null && !Number.isInteger(depuis)) {
    console.error('--depuis attend un numéro de ligne entier.');
    process.exit(2);
  }
  const j = process.argv.indexOf('--sorties-depuis');
  const sortiesDepuis = j >= 0 ? Number(process.argv[j + 1]) : null;
  if (sortiesDepuis !== null && !Number.isInteger(sortiesDepuis)) {
    console.error('--sorties-depuis attend un numéro de ligne entier.');
    process.exit(2);
  }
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
          ...(depuis === null
            ? {}
            : { lignesAjoutees: await analyserLignesAjoutees(octets, depuis) }),
          ...(sortiesDepuis === null
            ? {}
            : { sortiesAjoutees: await analyserSortiesAjoutees(octets, sortiesDepuis) }),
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
