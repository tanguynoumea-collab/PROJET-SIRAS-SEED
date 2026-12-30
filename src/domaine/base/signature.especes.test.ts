// Test décisif D-26 : si une empreinte change ici, les exports signés aujourd'hui seraient refusés.
// Corriger le code, jamais la constante.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_EXPORT_ESPECES } from '../../../tests/fixtures/chemins';
import { lireTexte, ouvrirClasseur } from '../xlsx/zip';
import { lireSignature, validerExportSiras } from './signature';

const EMPREINTE = '826ca7fb20af5e801cf2793e3861379f60fdb72f427e246e86e481a8080817d1';
const EMPREINTE_ESPECES = 'dbf03494c49042845bb5d4f371c2a13305b939ce00941d20c10481ae01b50fb8';
const LOTS = 47;
const MOUVEMENTS = 22;
const ESPECES_RENSEIGNEES = 5;

const lireExport = (): Uint8Array => new Uint8Array(readFileSync(CHEMIN_EXPORT_ESPECES));

describe("compatibilité des exports portant l'empreinte des espèces", () => {
  it("accepte l'export figé", async () => {
    const r = await validerExportSiras(lireExport());
    expect(r).toMatchObject({
      ok: true,
      resume: { lots: LOTS, mouvements: MOUVEMENTS, especesRenseignees: ESPECES_RENSEIGNEES },
    });
  });

  it('porte les deux empreintes figées', async () => {
    const signature = lireSignature(await ouvrirClasseur(lireExport()));
    expect(signature).toMatchObject({
      format: '2',
      empreinte: EMPREINTE,
      empreinteEspeces: EMPREINTE_ESPECES,
    });
  });

  it("déclare l'empreinte des espèces dans les propriétés du classeur", async () => {
    const xml = lireTexte(await ouvrirClasseur(lireExport()), 'docProps/custom.xml');
    expect(xml).toContain('SIRAS_EMPREINTE_ESPECES');
  });
});
