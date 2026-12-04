import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decoderAnnexe } from '../../src/domaine/base/annexe';
import {
  lireSignature,
  signerClasseur,
  validerExportSiras,
} from '../../src/domaine/base/signature';
import { ouvrirClasseur } from '../../src/domaine/xlsx/zip';
import { annexeDev, construireAnnexeDev } from './annexeDev';

const mini = new Uint8Array(readFileSync('tests/fixtures/mini-classeur.xlsx'));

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

  it("ne s'applique qu'en serve", () => {
    expect(annexeDev().apply).toBe('serve');
  });
});
