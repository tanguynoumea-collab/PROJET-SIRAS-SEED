import { describe, expect, it, vi } from 'vitest';
import { resoudreAvec, resoudrePlateforme } from './resoudrePlateforme';

type Surcharges = Partial<Record<string, () => unknown>>;

// Faux objet Claude construit pour le test (pas le factice).
function fauxClaude(surcharges: Surcharges = {}): Claude {
  const defauts: Record<string, () => unknown> = {
    assets: () => ({ list: async () => ({ assets: [], usage: {} }) }),
    db: () => ({ doc: () => ({ get: async () => ({ exists: false }) }) }),
    sample: () => ({
      limits: async () => ({
        maxPromptBytes: 1000,
        images: { maxCount: 4, maxInputBytes: 1, mediaTypes: [] },
      }),
    }),
    downloads: () => ({ save: async () => ({ status: 'saved' }) }),
  };
  const table = { ...defauts, ...surcharges };
  return {
    use: async (nom: string) => {
      const f = table[nom];
      return f ? f() : null;
    },
  } as unknown as Claude;
}

const rejetCode = (code: string) => () => {
  throw Object.assign(new Error('refus'), { code });
};

function envReel(claude: Claude, extra: { delaiSondeMs?: number } = {}) {
  return { dev: false, claude, chargerFactice: vi.fn(), ...extra };
}

describe('resoudreAvec', () => {
  it('use() résolvant null donne absente', async () => {
    const p = await resoudreAvec(envReel(fauxClaude({ db: () => null })));
    expect(p.capacites.db.statut).toBe('absente');
    expect(p.db).toBeNull();
  });

  it('sonde réussie donne disponible', async () => {
    const p = await resoudreAvec(envReel(fauxClaude()));
    expect(p.mode).toBe('reel');
    for (const nom of ['sample', 'assets', 'db', 'downloads'] as const) {
      expect(p.capacites[nom].statut).toBe('disponible');
      expect(p[nom]).not.toBeNull();
    }
    expect(p.limitesSample).toEqual({
      maxPromptBytes: 1000,
      imagesMax: 4,
      modelTiers: null,
    });
  });

  it('modelTiers de limits() est recopié quand il est présent', async () => {
    const p = await resoudreAvec(
      envReel(
        fauxClaude({
          sample: () => ({
            limits: async () => ({
              maxPromptBytes: 1000,
              images: { maxCount: 3, maxInputBytes: 1, mediaTypes: [] },
              modelTiers: ['default', 'complex'],
            }),
          }),
        }),
      ),
    );
    expect(p.limitesSample?.modelTiers).toEqual(['default', 'complex']);
    expect(p.limitesSample?.imagesMax).toBe(3);
  });

  it('not_granted donne refusee', async () => {
    const p = await resoudreAvec(
      envReel(
        fauxClaude({
          assets: () => ({ list: async () => rejetCode('not_granted')() }),
        }),
      ),
    );
    expect(p.capacites.assets.statut).toBe('refusee');
    expect(p.assets).toBeNull();
  });

  it('autre code ou code inconnu donne indisponible', async () => {
    const p = await resoudreAvec(
      envReel(
        fauxClaude({
          assets: () => ({ list: async () => rejetCode('store_unavailable')() }),
          db: () => ({ doc: () => ({ get: async () => rejetCode('mystere')() }) }),
        }),
      ),
    );
    expect(p.capacites.assets.statut).toBe('indisponible');
    expect(p.capacites.assets.detail).toContain('store_unavailable');
    expect(p.capacites.db.statut).toBe('indisponible');
  });

  it('une sonde trop lente donne indisponible', async () => {
    const p = await resoudreAvec(
      envReel(fauxClaude({ assets: () => ({ list: () => new Promise(() => {}) }) }), {
        delaiSondeMs: 20,
      }),
    );
    expect(p.capacites.assets.statut).toBe('indisponible');
  });

  it('sample sans images donne indisponible (images_unavailable)', async () => {
    const p = await resoudreAvec(
      envReel(fauxClaude({ sample: () => ({ limits: async () => ({ maxPromptBytes: 10 }) }) })),
    );
    expect(p.capacites.sample.statut).toBe('indisponible');
    expect(p.capacites.sample.detail).toContain('images_unavailable');
    expect(p.sample).toBeNull();
    expect(p.limitesSample).toBeNull();
  });

  it('use() qui rejette donne indisponible', async () => {
    const p = await resoudreAvec(
      envReel(
        fauxClaude({
          downloads: rejetCode('capability_disabled'),
        }),
      ),
    );
    expect(p.capacites.downloads.statut).toBe('indisponible');
    expect(p.downloads).toBeNull();
  });

  it('hors claude.ai en production : hors-claude, factice jamais chargé', async () => {
    const chargerFactice = vi.fn();
    const p = await resoudreAvec({ dev: false, claude: undefined, chargerFactice });
    expect(p.mode).toBe('hors-claude');
    expect(Object.values(p.capacites).every((c) => c.statut === 'absente')).toBe(true);
    expect(chargerFactice).not.toHaveBeenCalled();
  });

  it('hors claude.ai en dev : factice chargé une fois', async () => {
    const chargerFactice = vi.fn(async () => fauxClaude());
    const p = await resoudreAvec({ dev: true, claude: undefined, chargerFactice });
    expect(p.mode).toBe('factice');
    expect(chargerFactice).toHaveBeenCalledTimes(1);
  });

  it('window.claude présent : mode reel même en dev', async () => {
    const chargerFactice = vi.fn();
    const p = await resoudreAvec({ dev: true, claude: fauxClaude(), chargerFactice });
    expect(p.mode).toBe('reel');
    expect(chargerFactice).not.toHaveBeenCalled();
  });
});

describe('resoudrePlateforme', () => {
  it('renvoie la même promesse (résolution unique)', () => {
    expect(resoudrePlateforme()).toBe(resoudrePlateforme());
  });
});

describe('lireAssetTexte', () => {
  const reponse = (corps: string, statut: number, type: string) =>
    ({
      ok: statut >= 200 && statut < 300,
      status: statut,
      headers: { get: () => type },
      text: async () => corps,
    }) as unknown as Response;
  const envReel = (fetchImpl: typeof fetch) => ({
    dev: false,
    claude: fauxClaude(),
    chargerFactice: () => Promise.reject(new Error('non')),
    fetchImpl,
  });

  it('réel : lit /_blob/<id>', async () => {
    const f = vi.fn(async (url: string) =>
      reponse(url === '/_blob/x1' ? 'abc' : '', 200, 'text/plain'),
    );
    const p = await resoudreAvec(envReel(f as unknown as typeof fetch));
    expect(await p.lireAssetTexte?.('x1')).toBe('abc');
    expect(f.mock.calls[0]?.[0]).toBe('/_blob/x1');
  });

  it('réel : 404 et page HTML sont « introuvable »', async () => {
    for (const r of [
      reponse('', 404, 'text/plain'),
      reponse('<html>', 200, 'text/html; charset=utf-8'),
    ]) {
      const p = await resoudreAvec(envReel((async () => r) as unknown as typeof fetch));
      await expect(p.lireAssetTexte?.('x')).rejects.toMatchObject({ code: 'introuvable' });
    }
  });

  it('réel : 500, 502 et 503 sont « injoignable », même avec un corps HTML', async () => {
    for (const statut of [500, 502, 503]) {
      const r = reponse('<html>', statut, 'text/html');
      const p = await resoudreAvec(envReel((async () => r) as unknown as typeof fetch));
      await expect(p.lireAssetTexte?.('x')).rejects.toMatchObject({ code: 'injoignable' });
    }
  });

  it('réel : un fetch rejeté est « injoignable »', async () => {
    const panne = new TypeError('Failed to fetch');
    const p = await resoudreAvec(
      envReel((async () => {
        throw panne;
      }) as unknown as typeof fetch),
    );
    await expect(p.lireAssetTexte?.('x')).rejects.toMatchObject({
      code: 'injoignable',
      cause: panne,
    });
  });

  it('factice : relit un asset téléversé', async () => {
    const { creerClaudeFactice } = await import('./factice/creerClaudeFactice');
    const factice = creerClaudeFactice();
    const p = await resoudreAvec({
      dev: true,
      claude: undefined,
      chargerFactice: async () => factice,
    });
    const assets = await factice.use('assets');
    const r = await assets!.upload(new Blob(['salut'], { type: 'text/plain' }));
    expect(await p.lireAssetTexte?.(r.id)).toBe('salut');
  });

  it('hors Claude : null', async () => {
    const p = await resoudreAvec({
      dev: false,
      claude: undefined,
      chargerFactice: () => Promise.reject(new Error('non')),
    });
    expect(p.lireAssetTexte).toBeNull();
  });
});

describe('lireAssetBlob', () => {
  const reponse = (statut: number, type: string) =>
    ({
      ok: statut >= 200 && statut < 300,
      headers: { get: () => type },
      blob: async () => new Blob(['img'], { type: 'image/jpeg' }),
    }) as unknown as Response;
  const envReel = (fetchImpl: typeof fetch) => ({
    dev: false,
    claude: fauxClaude(),
    chargerFactice: () => Promise.reject(new Error('non')),
    fetchImpl,
  });

  it('réel : lit /_blob/<id> en Blob', async () => {
    const f = vi.fn(async () => reponse(200, 'image/jpeg'));
    const p = await resoudreAvec(envReel(f as unknown as typeof fetch));
    const blob = await p.lireAssetBlob?.('abc');
    expect(blob?.size).toBe(3);
    expect(f.mock.calls[0]).toEqual(['/_blob/abc', { cache: 'no-store' }]);
  });

  it('réel : réponse non ok ou page HTML rejette', async () => {
    for (const r of [reponse(404, 'image/jpeg'), reponse(200, 'text/html')]) {
      const p = await resoudreAvec(envReel((async () => r) as unknown as typeof fetch));
      await expect(p.lireAssetBlob?.('x')).rejects.toMatchObject({ code: 'introuvable' });
    }
  });

  it('factice : relit le Blob téléversé', async () => {
    const { creerClaudeFactice } = await import('./factice/creerClaudeFactice');
    const factice = creerClaudeFactice();
    const p = await resoudreAvec({
      dev: true,
      claude: undefined,
      chargerFactice: async () => factice,
    });
    const assets = await factice.use('assets');
    const r = await assets!.upload(new Blob(['pixels'], { type: 'image/jpeg' }));
    const blob = await p.lireAssetBlob?.(r.id);
    expect(await blob?.text()).toBe('pixels');
  });

  it('hors Claude : null', async () => {
    const p = await resoudreAvec({
      dev: false,
      claude: undefined,
      chargerFactice: () => Promise.reject(new Error('non')),
    });
    expect(p.lireAssetBlob).toBeNull();
  });
});
