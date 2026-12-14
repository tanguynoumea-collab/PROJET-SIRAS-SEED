import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { preparerExport, validerExportSiras } from '../../src/domaine/base/signature';
import { ajouterLignes } from '../../src/domaine/xlsx/ajouterLignes';
import { lireClasseurV2 } from '../../src/domaine/xlsx/lectureV2';
import { valeursLotFictif } from '../fixtures/baseV2';

// Base v2 issue de la migration : sur le poste de développement seulement (donnees/ est ignoré).
const V2 = process.env['SIRAS_V2'] ?? 'donnees/migration/Stock_graines_v2.xlsx';

describe.skipIf(!existsSync(V2))('signature sur la base v2 réelle', () => {
  it('signe, valide, refuse une ligne ajoutée', async () => {
    const octets = new Uint8Array(readFileSync(V2));
    const debut = performance.now();
    const export_ = await preparerExport(octets, new Date());
    const duree = Math.round(performance.now() - debut);
    console.log(`preparerExport : ${duree} ms`);
    expect(duree).toBeLessThan(10_000);

    const r = await validerExportSiras(export_.octets);
    expect(r.ok).toBe(true);
    const lu = await lireClasseurV2(octets);
    if (r.ok) {
      expect(r.resume.lots).toBe(lu.lots.length);
      expect(r.resume.mouvements).toBe(lu.mouvements.length);
    }
    const ajoute = await ajouterLignes(export_.octets, [
      { table: 'TabStock', valeurs: valeursLotFictif(9) },
    ]);
    expect(await validerExportSiras(ajoute.bytes)).toMatchObject({ ok: false, code: 'modifie' });
  }, 180_000);
});
