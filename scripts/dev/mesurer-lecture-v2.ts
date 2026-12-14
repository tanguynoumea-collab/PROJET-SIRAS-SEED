// Mesure locale du temps de lecture d'une base v2 (aucune donnée affichée, seulement des durées et des comptes).
// Usage : npx tsx scripts/dev/mesurer-lecture-v2.ts <chemin.xlsx> [repetitions]
import { readFileSync } from 'node:fs';
import { lireClasseurV2 } from '../../src/domaine/xlsx/lectureV2';
import { ouvrirClasseur } from '../../src/domaine/xlsx/zip';

async function principal(): Promise<void> {
  const chemin = process.argv[2];
  const repetitions = Number(process.argv[3] ?? '3');
  if (!chemin) throw new Error('Chemin du classeur attendu.');
  const octets = new Uint8Array(readFileSync(chemin));
  for (let i = 0; i < repetitions; i++) {
    const t0 = performance.now();
    const zip = await ouvrirClasseur(octets);
    const t1 = performance.now();
    const classeur = await lireClasseurV2(octets);
    const t2 = performance.now();
    console.log(
      `essai ${i + 1} : ouverture ${Math.round(t1 - t0)} ms, lecture complète ${Math.round(t2 - t1)} ms, ` +
        `${classeur.lots.length} lots, ${classeur.mouvements.length} mouvements, ${classeur.tests.length} tests`,
    );
    void zip;
  }
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
