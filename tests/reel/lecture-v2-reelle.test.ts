import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calculerVue } from '../../src/domaine/stock/vueLots';
import { lireClasseurV2 } from '../../src/domaine/xlsx/lectureV2';

// Base v2 issue de la migration : lecture seule, sur le poste de développement seulement
// (donnees/ est ignoré par git, le dépôt est public).
const V2 = process.env['SIRAS_V2'] ?? 'donnees/migration/Stock_graines_v2.xlsx';

if (!existsSync(V2)) {
  console.warn(`lecture-v2-reelle sautée : ${V2} absent (normal hors du poste de développement).`);
}

describe.skipIf(!existsSync(V2))('lecture de la vraie base v2', () => {
  it('se lit vite, et la vue range chaque lot dans un statut', async () => {
    const octets = new Uint8Array(readFileSync(V2));
    const debut = performance.now();
    const c = await lireClasseurV2(octets);
    const duree = Math.round(performance.now() - debut);
    console.log(
      `Lots : ${c.lots.length}, mouvements : ${c.mouvements.length}, tests : ${c.tests.length}, lecture : ${duree} ms`,
    );
    expect(duree).toBeLessThan(5_000);
    expect(c.lots.length).toBeGreaterThan(2000);

    const vue = calculerVue(c);
    const somme = Object.values(vue.compteurs).reduce((a, b) => a + b, 0);
    expect(somme).toBe(c.lots.length);
    expect(vue.lots.every((l) => l.statut !== '')).toBe(true);
  }, 60_000);
});
