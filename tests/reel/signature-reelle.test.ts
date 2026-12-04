import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { preparerExport, validerExportSiras } from '../../src/domaine/base/signature';
import { ajouterLigne } from '../../src/domaine/xlsx/ajouterLigne';

const BASE = process.env['SIRAS_BASE'] ?? 'donnees/prepare/Stock_graines_base_v1.xlsx';

describe.skipIf(!existsSync(BASE))('signature sur la base préparée réelle', () => {
  it('signe, valide, refuse une ligne ajoutée', async () => {
    const octets = new Uint8Array(readFileSync(BASE));
    const debut = performance.now();
    const export_ = await preparerExport(octets, new Date());
    const duree = Math.round(performance.now() - debut);
    console.log(`preparerExport : ${duree} ms`);
    expect(duree).toBeLessThan(5000);

    const r = await validerExportSiras(export_.octets);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.resume.lots).toBe(2801);
      expect(r.resume.sorties).toBe(181);
    }
    const ajoute = await ajouterLigne(export_.octets, 'TabStock', {
      'Numéro de lot': { type: 'texte', valeur: '269999' },
    });
    expect(await validerExportSiras(ajoute.bytes)).toMatchObject({ ok: false, code: 'modifie' });
  }, 120_000);
});
