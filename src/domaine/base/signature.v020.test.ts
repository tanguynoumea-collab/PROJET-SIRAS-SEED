// Test décisif D-04 : si l'empreinte change ici, tous les exports et l'annexe signés en v0.2.0
// seraient refusés. Corriger le code, jamais la constante.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_EXPORT_V020, CHEMIN_MINI_V2 } from '../../../tests/fixtures/chemins';
import { lireClasseurV2 } from '../xlsx/lectureV2';
import { lireTexte, ouvrirClasseur } from '../xlsx/zip';
import { empreinteContenuV2, lireSignature, validerExportSiras } from './signature';

const EMPREINTE_V020 = '42a0c55abfce1e8a08f834505e83b852f75854c1f3d94499bcb67372931a15d7';

const exportV020 = new Uint8Array(readFileSync(CHEMIN_EXPORT_V020));
const miniV2 = new Uint8Array(readFileSync(CHEMIN_MINI_V2));

describe('compatibilité avec la v0.2.0', () => {
  it("accepte l'export figé : 29 lots, 16 mouvements", async () => {
    const r = await validerExportSiras(exportV020);
    expect(r).toMatchObject({ ok: true, resume: { lots: 29, mouvements: 16 } });
  });

  it('porte la signature au format 2 avec l’empreinte figée', async () => {
    const signature = lireSignature(await ouvrirClasseur(exportV020));
    expect(signature).toMatchObject({ format: '2', empreinte: EMPREINTE_V020 });
  });

  it('calcule la même empreinte principale sur la mini-base', async () => {
    expect(await empreinteContenuV2(await lireClasseurV2(miniV2))).toBe(EMPREINTE_V020);
  });

  it("ne porte pas d'empreinte des attributs d'espèce", async () => {
    const xml = lireTexte(await ouvrirClasseur(exportV020), 'docProps/custom.xml');
    expect(xml).toContain('SIRAS_EMPREINTE');
    expect(xml).not.toContain('SIRAS_EMPREINTE_ESPECES');
  });
});
