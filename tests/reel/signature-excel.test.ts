import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireSignature, validerExportSiras } from '../../src/domaine/base/signature';
import { ouvrirClasseur } from '../../src/domaine/xlsx/zip';

// Preuve APP-09 (phase 7) : l'export v2 signé par l'app, réenregistré par Excel (COM, voir
// verifier-signature-com.ps1 et le plan 07-06), garde sa signature et reste accepté comme secours.
// Le refus d'un export v1 est couvert sans données réelles par src/domaine/base/signature.test.ts.
const DOSSIER = process.env['SIRAS_RECETTE_SIGNATURE'] ?? 'donnees/prepare/recette-signature';
const COPIE = `${DOSSIER}/export-resauve-excel.xlsx`;
const JSON_COM = `${DOSSIER}/verif-signature-com.json`;

describe.skipIf(!existsSync(COPIE) || !existsSync(JSON_COM))(
  'signature après réenregistrement Excel',
  () => {
    it("la signature d'un export v2 survit au réenregistrement par Excel et reste acceptée", async () => {
      const octets = new Uint8Array(readFileSync(COPIE));
      const com = JSON.parse(readFileSync(JSON_COM, 'utf-8').replace(/^\uFEFF/, '')) as {
        empreinteLue: string;
      };
      const signature = lireSignature(await ouvrirClasseur(octets));
      expect(signature).not.toBeNull();
      expect(signature?.empreinte).toBe(com.empreinteLue);
      expect(await validerExportSiras(octets)).toMatchObject({ ok: true });
    }, 120_000);
  },
);
