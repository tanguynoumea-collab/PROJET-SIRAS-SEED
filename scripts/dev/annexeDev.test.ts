import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decoderAnnexe } from '../../src/domaine/base/annexe';
import {
  lireSignature,
  signerClasseur,
  validerExportSiras,
} from '../../src/domaine/base/signature';
import { detecterFormat } from '../../src/domaine/xlsx/format';
import { ouvrirClasseur } from '../../src/domaine/xlsx/zip';
import { annexeDev, choisirSource, construireAnnexeDev } from './annexeDev';

const mini = new Uint8Array(readFileSync('tests/fixtures/v2/mini-v2.xlsx'));

describe('annexe de développement', () => {
  it('produit une annexe décodable dont les octets sont un export signé valide', async () => {
    const texte = await construireAnnexeDev(mini, 'mini.xlsx');
    const { octets, nom } = await decoderAnnexe(texte);
    expect(nom).toBe('mini.xlsx');
    expect((await validerExportSiras(octets)).ok).toBe(true);
  });

  it('ne re-signe pas un classeur déjà signé', async () => {
    const signe = await signerClasseur(mini, '2026-01-01T00:00:00.000Z');
    const { octets } = await decoderAnnexe(await construireAnnexeDev(signe, 'x.xlsx'));
    expect(octets).toEqual(signe);
    const sig = lireSignature(await ouvrirClasseur(octets));
    expect(sig?.exporteLe).toBe('2026-01-01T00:00:00.000Z');
  });

  it('sans variable ni base préparée, la source est la fixture v2', () => {
    const avant = process.env['SIRAS_ANNEXE_SOURCE'];
    delete process.env['SIRAS_ANNEXE_SOURCE'];
    try {
      const attendu = existsSync(resolve('donnees/prepare/Stock_graines_base_v2.xlsx'))
        ? resolve('donnees/prepare/Stock_graines_base_v2.xlsx')
        : resolve('tests/fixtures/v2/mini-v2.xlsx');
      expect(choisirSource()).toBe(attendu);
    } finally {
      if (avant !== undefined) process.env['SIRAS_ANNEXE_SOURCE'] = avant;
    }
  });

  it('une base v1 est servie telle quelle, sans signature (DR2-B5)', async () => {
    const v1 = new Uint8Array(readFileSync('tests/fixtures/mini-classeur.xlsx'));
    const texte = await construireAnnexeDev(v1, 'mini-classeur.xlsx');
    const { octets } = await decoderAnnexe(texte);
    expect(Buffer.from(octets).equals(Buffer.from(v1))).toBe(true);
    const zip = await ouvrirClasseur(octets);
    expect(detecterFormat(zip)).toBe('v1');
    expect(lireSignature(zip)).toBeNull();
  });

  it("ne s'applique qu'en serve", () => {
    expect(annexeDev().apply).toBe('serve');
  });
});
