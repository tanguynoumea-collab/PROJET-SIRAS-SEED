import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validerExportSiras } from '../../src/domaine/base/signature';
import { CHEMIN_MINI, CHEMIN_MINI_V2 } from '../../tests/fixtures/chemins';
import { preparerTransmission } from './preparer-transmission';

const lire = (c: string): Uint8Array => new Uint8Array(readFileSync(c));

describe('preparerTransmission', () => {
  it('signe une base v2 et rend ses comptes', async () => {
    const r = await preparerTransmission(lire(CHEMIN_MINI_V2), new Date(2026, 11, 14));
    expect(r.nom).toBe('SIRAS_base_20261214.xlsx');
    expect(r.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(r.lots).toBe(29);
    expect(r.mouvements).toBe(16);
    expect((await validerExportSiras(r.octets)).ok).toBe(true);
  });

  it('refuse un classeur au format 1', async () => {
    await expect(preparerTransmission(lire(CHEMIN_MINI), new Date(2026, 11, 14))).rejects.toThrow(
      /format 1/,
    );
  });
});
