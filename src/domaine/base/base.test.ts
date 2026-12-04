import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { decoderAnnexe, ErreurAnnexe, schemaAnnexe } from './annexe';
import { depuisBase64, versBase64 } from './base64';
import { sha256Hex } from './empreinte';
import { segmentLot } from './segmentLot';

const VALIDE = /^[A-Za-z0-9_\-.~:@+]{1,200}$/;

describe('base64 par morceaux', () => {
  it('aller-retour exact et identique à Buffer', () => {
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 0, maxLength: 200_000 }), (o) => {
        const b64 = versBase64(o);
        expect(b64).toBe(Buffer.from(o).toString('base64'));
        expect(Array.from(depuisBase64(b64))).toEqual(Array.from(o));
      }),
      { numRuns: 15 },
    );
  });
});

describe('sha256Hex', () => {
  it('vecteur connu', async () => {
    expect(await sha256Hex(new TextEncoder().encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

async function annexe(
  octets: Uint8Array,
  surcharge: Record<string, unknown> = {},
): Promise<string> {
  return JSON.stringify({
    format: 'siras-base-v1',
    nom: 'base.xlsx',
    octets: octets.length,
    sha256: await sha256Hex(octets),
    b64: versBase64(octets),
    ...surcharge,
  });
}

describe('decoderAnnexe', () => {
  const octets = new Uint8Array([1, 2, 3, 4, 5, 250]);
  it('décode une annexe valide, avec ou sans BOM', async () => {
    const texte = await annexe(octets);
    const r = await decoderAnnexe(texte);
    expect(r.nom).toBe('base.xlsx');
    expect(Array.from(r.octets)).toEqual(Array.from(octets));
    expect((await decoderAnnexe('\uFEFF' + texte)).octets).toHaveLength(6);
    expect(schemaAnnexe.safeParse(JSON.parse(texte)).success).toBe(true);
  });
  it('refuse en « illisible » JSON cassé, format, sha256 hors hex', async () => {
    const sha = await sha256Hex(octets);
    for (const t of [
      '{pas du json',
      await annexe(octets, { format: 'autre' }),
      await annexe(octets, { sha256: sha.toUpperCase() }),
      await annexe(octets, { sha256: 'zz' }),
      await annexe(octets, { b64: '***' }),
    ]) {
      await expect(decoderAnnexe(t)).rejects.toMatchObject({ code: 'illisible' });
    }
  });
  it('refuse en « empreinte » une taille ou un SHA différents', async () => {
    await expect(decoderAnnexe(await annexe(octets, { octets: 7 }))).rejects.toBeInstanceOf(
      ErreurAnnexe,
    );
    await expect(decoderAnnexe(await annexe(octets, { octets: 7 }))).rejects.toMatchObject({
      code: 'empreinte',
    });
    await expect(
      decoderAnnexe(await annexe(octets, { sha256: 'a'.repeat(64) })),
    ).rejects.toMatchObject({ code: 'empreinte' });
  });
});

describe('segmentLot', () => {
  it('garde un numéro simple, encode le reste', () => {
    expect(segmentLot('264903')).toBe('264903');
    expect(segmentLot('2649 03bis')).toBe(
      'x' +
        [...new TextEncoder().encode('2649 03bis')]
          .map((o) => o.toString(16).padStart(2, '0'))
          .join(''),
    );
    expect(segmentLot('.').startsWith('x')).toBe(true);
    expect(segmentLot('..').startsWith('x')).toBe(true);
  });
  it('respecte toujours le motif autorisé', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 90 }), (s) => {
        expect(segmentLot(s)).toMatch(VALIDE);
      }),
    );
  });
});
