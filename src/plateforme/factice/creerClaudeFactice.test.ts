import { afterEach, describe, expect, it, vi } from 'vitest';
import { LIMITES_FACTICE } from './limites';
import { creerClaudeFactice, optionsDepuisUrl } from './creerClaudeFactice';
import type { OptionsFactice } from './creerClaudeFactice';

afterEach(() => {
  vi.useRealTimers();
});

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
    expect((await ref.acquire({ holder: 'A', ttlMs: 1_000 })).acquired).toBe(true);
    expect((await ref.acquire({ holder: 'B', ttlMs: 1_000 })).acquired).toBe(false);
    t += 1_001;
    expect((await ref.acquire({ holder: 'B', ttlMs: 1_000 })).acquired).toBe(true);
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

describe('sample : erreurs, délai, annulation, appels', () => {
  const image = () => new Blob(['i'], { type: 'image/jpeg' });

  it.each([
    'not_granted',
    'session_expired',
    'upstream_error',
    'refused',
    'image_rejected',
  ] as const)('erreurs.sample = %s : json rejette avec ce code', async (code) => {
    const { objet } = await capacite({ erreurs: { sample: code } }, 'sample');
    await expect(objet.json('x')).rejects.toMatchObject({ code });
  });

  it('délai simulé puis abandon du signal : cancelled', async () => {
    vi.useFakeTimers();
    const { objet } = await capacite({ delaiSampleMs: 200 }, 'sample');
    const c = new AbortController();
    const t0 = Date.now();
    const p = objet.json('x', { signal: c.signal });
    const verdict = expect(p).rejects.toMatchObject({ code: 'cancelled' });
    setTimeout(() => c.abort(), 50);
    await vi.advanceTimersByTimeAsync(50);
    await verdict;
    // Horloge simulée : le délai de 200 ms n'a pas été consommé.
    expect(Date.now() - t0).toBe(50);
  });

  it('un signal déjà abandonné rejette tout de suite', async () => {
    const { objet } = await capacite({ delaiSampleMs: 200 }, 'sample');
    const c = new AbortController();
    c.abort();
    await expect(objet.json('x', { signal: c.signal })).rejects.toMatchObject({
      code: 'cancelled',
    });
  });

  it('sans abandon, le délai est respecté puis la réponse rendue', async () => {
    const { objet } = await capacite(
      { delaiSampleMs: 30, reponsesSample: () => ({ ok: true }) },
      'sample',
    );
    expect(await objet.json('x')).toEqual({ ok: true });
  });

  it('reponsesSample reçoit images et modelTier ; appelsSample les relève', async () => {
    const vus: unknown[] = [];
    const { f, objet } = await capacite(
      {
        reponsesSample: (_i, o) => {
          vus.push({ n: o?.images?.length, tier: o?.modelTier });
          return {};
        },
      },
      'sample',
    );
    await objet.json('x', { images: [image(), image()], modelTier: 'complex', cache: false });
    await objet.json('y');
    expect(vus).toEqual([
      { n: 2, tier: 'complex' },
      { n: 0, tier: undefined },
    ]);
    expect(f.appelsSample()).toEqual([
      { images: 2, modelTier: 'complex', cache: false },
      { images: 0 },
    ]);
  });

  it('limits().modelTiers : défaut, personnalisé, absent', async () => {
    const a = await capacite(undefined, 'sample');
    expect((await a.objet.limits()).modelTiers).toEqual(['default', 'complex', 'quick']);
    const b = await capacite({ modelTiers: ['default'] }, 'sample');
    expect((await b.objet.limits()).modelTiers).toEqual(['default']);
    const c = await capacite({ modelTiers: null }, 'sample');
    expect((await c.objet.limits()).modelTiers).toBeUndefined();
  });

  it('lireBlob rend le Blob téléversé', async () => {
    const { f, objet } = await capacite(undefined, 'assets');
    const r = await objet.upload(new Blob(['pixels'], { type: 'image/jpeg' }));
    expect(await (await f.lireBlob(r.url)).text()).toBe('pixels');
  });

  it("?erreur=session_expired configure l'erreur de sample", () => {
    expect(optionsDepuisUrl('?erreur=session_expired').erreurs).toEqual({
      sample: 'session_expired',
    });
    expect(optionsDepuisUrl('?erreur=inconnue').erreurs).toBeUndefined();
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

describe('pannes, journal, inspection', () => {
  it('journalise chaque appel dans l ordre et les compte', async () => {
    const { f, objet } = await capacite(undefined, 'db');
    await objet.doc('base/verrou').acquire({ holder: 'A' });
    await objet.doc('base/pointeur').get();
    await f.lireTexte('/_blob/zz').catch(() => undefined);
    expect(f.journal()).toEqual(['db.acquire base/verrou', 'db.get base/pointeur', 'lireTexte zz']);
    expect(f.compterAppels()).toBe(3);
  });

  it('tombe en panne au n-ième appel, une seule fois, sans effet', async () => {
    const { f, objet } = await capacite({ pannes: { auAppel: 2 } }, 'db');
    const ref = objet.doc('base/pointeur');
    await ref.set({ v: 1 });
    await expect(ref.set({ v: 2 })).rejects.toMatchObject({ code: 'unavailable' });
    expect((await ref.get()).data()).toEqual({ v: 1 });
    await ref.set({ v: 3 });
    expect(f.inspecter().docs['base/pointeur']).toEqual({ v: 3 });
  });

  it('panne après effet : le document est écrit puis l appel rejette', async () => {
    const { f, objet } = await capacite(
      {
        pannes: {
          sur: (op) => (op === 'db.set' ? { code: 'unavailable', apresEffet: true } : null),
        },
      },
      'db',
    );
    await expect(objet.doc('base/pointeur').set({ v: 9 })).rejects.toMatchObject({
      code: 'unavailable',
    });
    expect(f.inspecter().docs['base/pointeur']).toEqual({ v: 9 });
  });

  it('borne ttlMs et renouvelle le bail du même holder', async () => {
    let t = 0;
    const { objet } = await capacite({ maintenant: () => t }, 'db');
    const ref = objet.doc('base/verrou');
    const a = await ref.acquire({ holder: 'A', ttlMs: 500 });
    expect(a).toMatchObject({ acquired: true, expiresAt: new Date(1_000).toISOString() });
    const b = await ref.acquire({ holder: 'A', ttlMs: 10_000_000 });
    expect(b).toMatchObject({ acquired: true, expiresAt: new Date(600_000).toISOString() });
    expect(await ref.acquire({ holder: 'B' })).toMatchObject({ acquired: false, holder: 'A' });
    t = 700_000;
    expect(await ref.acquire({ holder: 'B' })).toMatchObject({ acquired: true });
    const c = await ref.acquire({ holder: 'B' });
    expect(c).toMatchObject({ expiresAt: new Date(730_000).toISOString() });
  });

  it('fromCache et refus de téléchargement', async () => {
    const { objet } = await capacite({ fromCache: () => true }, 'db');
    expect((await objet.doc('a/b').get()).metadata.fromCache).toBe(true);
    const { f, objet: dl } = await capacite({ refusTelechargement: 'declined' }, 'downloads');
    await expect(dl.save({ filename: 'x.xlsx', data: new Blob(['x']) })).rejects.toMatchObject({
      code: 'declined',
    });
    expect(f.journal()).toContain('downloads.save x.xlsx');
  });

  it('inspecter renvoie des copies', async () => {
    const { f, objet } = await capacite(undefined, 'db');
    await objet.doc('a/b').set({ v: 1 });
    (f.inspecter().docs['a/b'] as { v: number }).v = 5;
    expect(f.inspecter().docs['a/b']).toEqual({ v: 1 });
  });
});
