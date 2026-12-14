import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireSignature, validerExportSiras } from '../../src/domaine/base/signature';
import { ouvrirClasseur } from '../../src/domaine/xlsx/zip';

// Preuve : l'export signé, réenregistré par Excel (COM), reste reconnu (voir verifier-signature-com.ps1).
const DOSSIER = process.env['SIRAS_RECETTE_SIGNATURE'] ?? 'donnees/prepare/recette-signature';
const COPIE = `${DOSSIER}/export-resauve-excel.xlsx`;
const JSON_COM = `${DOSSIER}/verif-signature-com.json`;

describe.skipIf(!existsSync(COPIE) || !existsSync(JSON_COM))(
  'signature après réenregistrement Excel',
  () => {
    it("la signature survit ; un export v1 n'est plus accepté", async () => {
      const octets = new Uint8Array(readFileSync(COPIE));
      const com = JSON.parse(readFileSync(JSON_COM, 'utf-8').replace(/^\uFEFF/, '')) as {
        empreinteLue: string;
      };
      const signature = lireSignature(await ouvrirClasseur(octets));
      expect(signature).not.toBeNull();
      expect(signature?.empreinte).toBe(com.empreinteLue);
      // Export v1 (signature '1') : refusé comme secours depuis la phase 6 (D-09). La preuve COM
      // équivalente pour un export v2 est une recette de la phase 7 (APP-09).
      expect(await validerExportSiras(octets)).toMatchObject({ ok: false, code: 'format_inconnu' });
    }, 120_000);
  },
);
