import { describe, expect, it } from 'vitest';
import { LIMITES_FACTICE } from './limites';
import { creerClaudeFactice, optionsDepuisUrl } from './creerClaudeFactice';
import type { OptionsFactice } from './creerClaudeFactice';

async function capacite<K extends 'assets' | 'db' | 'sample' | 'downloads'>(
  options: OptionsFactice | undefined,
  nom: K,
) {
  const f = creerClaudeFactice(options);
  const objet = await f.use(nom);
  if (!objet) throw new Error('capacité nulle');
  return { f, objet: objet as NonNullable<ClaudeCapabilityMap[K]> };
}

describe('assets', () => {
  it('refuse un xlsx (unsupported_type)', async () => {
    const { objet } = await capacite(undefined, 'assets');
    const xlsx = new Blob(['x'], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await expect(objet.upload(xlsx)).rejects.toMatchObject({ code: 'unsupported_type' });
  });

  it('range un texte, le liste et le relit', async () => {
    const { f, objet } = await capacite(undefined, 'assets');
    const r = await objet.upload(new Blob(['salut'], { type: 'text/plain' }));
    expect(r.id).toMatch(/^[0-9a-f]{32}$/);
    expect(r.url).toBe(`/_blob/${r.id}`);
    const liste = await objet.list();
    expect(liste.assets.map((a) => a.id)).toContain(r.id);
    expect(liste.usage.files).toBe(1);
    expect(await f.lireTexte(r.url)).toBe('salut');
  });

  it('refuse plus de 20 Mio (too_large) et supprime de façon idempotente', async () => {
    const { objet } = await capacite(undefined, 'assets');
    const gros = new Blob([new Uint8Array(LIMITES_FACTICE.assetMaxOctets + 1)], {
      type: 'application/pdf',
    });
    await expect(objet.upload(gros)).rejects.toMatchObject({ code: 'too_large' });
    const r = await objet.upload(new Blob(['a'], { type: 'text/plain' }));
    expect(await objet.delete(r.id)).toEqual({ deleted: true });
    expect(await objet.delete(r.id)).toEqual({ deleted: false });
  });
});

describe('db', () => {
  it('lève TypeError pour un nombre impair de segments', async () => {
    const { objet } = await capacite(undefined, 'db');
    expect(() => objet.doc('spike')).toThrow(TypeError);
  });

  it('set puis get donne les mêmes données', async () => {
    const { objet } = await capacite(undefined, 'db');
    const ref = objet.doc('a/b');
    await ref.set({ x: 1 });
    expect((await ref.get()).data()).toEqual({ x: 1 });
  });

  it('refuse un document de plus de 256 Kio', async () => {
    const { objet } = await capacite(undefined, 'db');
    await expect(
      objet.doc('a/b').set({ gros: 'x'.repeat(LIMITES_FACTICE.dbDocMaxOctets) }),
    ).rejects.toMatchObject({ code: 'invalid_argument' });
  });

  it('bail : refusé au second détenteur, repris après expiration', async () => {
    let t = 1000;
    const { objet } = await capacite({ maintenant: () => t }, 'db');
    const ref = objet.doc('a/b');
    expect((await ref.acquire({ holder: 'A', ttlMs: 100 })).acquired).toBe(true);
    expect((await ref.acquire({ holder: 'B', ttlMs: 100 })).acquired).toBe(false);
    t += 101;
    expect((await ref.acquire({ holder: 'B', ttlMs: 100 })).acquired).toBe(true);
  });
});

describe('sample', () => {
  it('limits() annonce les images, sauf en mode sans-images', async () => {
    const a = await capacite(undefined, 'sample');
    expect((await a.objet.limits()).images?.maxCount).toBe(LIMITES_FACTICE.imagesMaxCount);
    const b = await capacite({ capacites: { sample: 'sans-images' } }, 'sample');
    expect((await b.objet.limits()).images).toBeUndefined();
    await expect(
      b.objet.json('x', { images: new Blob(['i'], { type: 'image/png' }) }),
    ).rejects.toMatchObject({ code: 'images_unavailable' });
  });

  it('rejette rate_limited sur demande', async () => {
    const { objet } = await capacite({ erreurs: { sample: 'rate_limited' } }, 'sample');
    await expect(objet.json('x')).rejects.toMatchObject({ code: 'rate_limited' });
  });
});

describe('capacités absentes ou refusées', () => {
  it('db en mode null : use() résout null', async () => {
    const f = creerClaudeFactice({ capacites: { db: 'null' } });
    expect(await f.use('db')).toBeNull();
  });

  it('assets en mode not_granted : use() résout, list() rejette', async () => {
    const { objet } = await capacite({ capacites: { assets: 'not_granted' } }, 'assets');
    await expect(objet.list()).rejects.toMatchObject({ code: 'not_granted' });
  });
});

describe('downloads', () => {
  it('refuse .exe, accepte .xlsx', async () => {
    const { objet } = await capacite(undefined, 'downloads');
    await expect(objet.save({ filename: 'x.exe', data: 'a' })).rejects.toMatchObject({
      code: 'rejected_extension',
    });
    expect(await objet.save({ filename: 'Stock.xlsx', data: 'a' })).toEqual({ status: 'saved' });
  });
});

describe('optionsDepuisUrl', () => {
  it('interprète cap et erreur', () => {
    expect(optionsDepuisUrl('?cap=aucune').capacites).toEqual({
      sample: 'null',
      assets: 'null',
      db: 'null',
      downloads: 'null',
    });
    expect(optionsDepuisUrl('?cap=sans-db,sans-images').capacites).toEqual({
      db: 'null',
      sample: 'sans-images',
    });
    expect(optionsDepuisUrl('?erreur=rate_limited').erreurs).toEqual({ sample: 'rate_limited' });
    expect(optionsDepuisUrl('?erreur=not_granted').capacites?.db).toBe('not_granted');
  });
});
