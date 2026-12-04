import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireSignature, validerExportSiras } from '../../src/domaine/base/signature';
import { ouvrirClasseur } from '../../src/domaine/xlsx/zip';

// Preuve : l'export signé, réenregistré par Excel (COM), reste reconnu (voir verifier-signature-com.ps1).
const DOSSIER = 'donnees/prepare/recette-signature';
const COPIE = `${DOSSIER}/export-resauve-excel.xlsx`;
const JSON_COM = `${DOSSIER}/verif-signature-com.json`;

describe.skipIf(!existsSync(COPIE) || !existsSync(JSON_COM))(
  'signature après réenregistrement Excel',
  () => {
    it('la signature survit et la restauration accepte la copie', async () => {
      const octets = new Uint8Array(readFileSync(COPIE));
      const com = JSON.parse(readFileSync(JSON_COM, 'utf-8').replace(/^\uFEFF/, '')) as {
        empreinteLue: string;
      };
      const signature = lireSignature(await ouvrirClasseur(octets));
      expect(signature).not.toBeNull();
      expect(signature?.empreinte).toBe(com.empreinteLue);
      expect((await validerExportSiras(octets)).ok).toBe(true);
    }, 120_000);
  },
);
