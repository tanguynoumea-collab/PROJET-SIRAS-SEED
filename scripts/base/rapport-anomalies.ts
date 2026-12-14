// Rapport d'anomalies de la base (BASE-02). Lecture seule de la source ; écrit anomalies.csv et RAPPORT_ANOMALIES.md.
// Usage : npx tsx scripts/base/rapport-anomalies.ts --source "<classeur.xlsx>" --sortie "<dossier>"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  detecterAnomalies,
  LIBELLES_CATEGORIES,
  ORDRE_CATEGORIES,
} from '../../src/domaine/v1/anomalies/detecterAnomalies';
import { versCsv, versMarkdown } from '../../src/domaine/v1/anomalies/formats';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';

function argument(nom: string, defaut: string): string {
  const i = process.argv.indexOf(nom);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  return v ?? defaut;
}

const source = argument(
  '--source',
  process.env.SIRAS_CLASSEUR ?? 'donnees/source/Stock_graines_15 oct 2026.xlsx',
);
const dossier = argument('--sortie', 'donnees/prepare');

if (!existsSync(source)) {
  console.error(`Classeur source introuvable : ${source}`);
  process.exit(2);
}

const classeur = await lireClasseur(new Uint8Array(readFileSync(source)));
const anomalies = detecterAnomalies(classeur);

mkdirSync(dossier, { recursive: true });
writeFileSync(join(dossier, 'anomalies.csv'), versCsv(anomalies), 'utf8');
writeFileSync(
  join(dossier, 'RAPPORT_ANOMALIES.md'),
  versMarkdown(anomalies, {
    source: resolve(source),
    genereLe: new Date().toLocaleDateString('fr-FR'),
    nbLots: classeur.lots.length,
    nbSorties: classeur.sorties.length,
  }),
  'utf8',
);

for (const c of ORDRE_CATEGORIES) {
  console.log(`${LIBELLES_CATEGORIES[c]} : ${anomalies.filter((a) => a.categorie === c).length}`);
}
console.log(`Total : ${anomalies.length}. Fichiers écrits dans ${resolve(dossier)}`);
