import { describe, expect, it } from 'vitest';
import type { Plateforme } from '../plateforme/types';
import { lirePhotoLot } from './photos';

type Db = NonNullable<Plateforme['db']>;
const dbDe = (get: () => Promise<unknown>): Db => ({ doc: () => ({ get }) }) as unknown as Db;

describe('lirePhotoLot', () => {
  it('rend null quand le document est absent', async () => {
    const db = dbDe(async () => ({ exists: false }));
    expect(await lirePhotoLot(db, 'X')).toBeNull();
  });

  it("rend l'identifiant de l'asset quand le document existe", async () => {
    const db = dbDe(async () => ({ exists: true, data: () => ({ assetId: 'a1' }) }));
    expect(await lirePhotoLot(db, 'X')).toEqual({ assetId: 'a1' });
  });

  it('rejette quand la lecture tombe en panne', async () => {
    const db = dbDe(async () => {
      throw new Error('panne');
    });
    await expect(lirePhotoLot(db, 'X')).rejects.toThrow('panne');
  });
});
