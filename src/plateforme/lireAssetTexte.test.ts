// Lecture directe de lireAssetTexteReel avec de vraies Response simulées (D-06).
import { describe, expect, it, vi } from 'vitest';
import { lireAssetTexteReel } from './lireAssetTexte';

function lecteur(f: (url: string, init?: RequestInit) => Promise<Response>) {
  const fetchImpl = vi.fn(f);
  return { fetchImpl, lire: lireAssetTexteReel(fetchImpl as unknown as typeof fetch) };
}

describe('lireAssetTexteReel', () => {
  it('503 : injoignable avec le statut', async () => {
    const { lire } = lecteur(async () => new Response('', { status: 503 }));
    await expect(lire('a')).rejects.toMatchObject({ code: 'injoignable', statut: 503 });
  });

  it('404 : introuvable', async () => {
    const { lire } = lecteur(async () => new Response('', { status: 404 }));
    await expect(lire('a')).rejects.toMatchObject({ code: 'introuvable' });
  });

  it('200 text/html : introuvable', async () => {
    const { lire } = lecteur(
      async () =>
        new Response('<html></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        }),
    );
    await expect(lire('a')).rejects.toMatchObject({ code: 'introuvable' });
  });

  it('200 text/plain : le contenu', async () => {
    const { lire } = lecteur(
      async () => new Response('QUJD', { status: 200, headers: { 'content-type': 'text/plain' } }),
    );
    expect(await lire('a')).toBe('QUJD');
  });

  it('fetch rejeté : injoignable, cause conservée', async () => {
    const panne = new TypeError('Failed to fetch');
    const { lire } = lecteur(async () => {
      throw panne;
    });
    await expect(lire('a')).rejects.toMatchObject({ code: 'injoignable', cause: panne });
  });

  it("appelle '/_blob/<id>' sans cache", async () => {
    const { fetchImpl, lire } = lecteur(
      async () => new Response('x', { status: 200, headers: { 'content-type': 'text/plain' } }),
    );
    await lire('abc');
    expect(fetchImpl).toHaveBeenCalledWith('/_blob/abc', { cache: 'no-store' });
  });
});
