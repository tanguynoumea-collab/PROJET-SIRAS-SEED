// Lecture du pointeur non confirmée (fromCache, hasPendingWrites) : jamais tenue pour confirmée (D-01).
import { beforeAll, describe, expect, it } from 'vitest';
import { octetsMiniV2 } from '../../tests/fixtures/baseV2';
import { preparerExport } from '../domaine/base/signature';
import { creerClaudeFactice, type OptionsFactice } from '../plateforme/factice/creerClaudeFactice';
import { creerDepot } from './depot';
import { ErreurDepot } from './erreurs';
import type { AnnexeLue, Depot } from './types';

let v1: Uint8Array;
let signe: Uint8Array;

beforeAll(async () => {
  // v1 / v2 : versions successives de la base (v2 = v1 plus un lot), toutes deux au format 2.
  v1 = octetsMiniV2();
  signe = (await preparerExport(v1, new Date('2026-12-04T09:00:00Z'))).octets;
});

type Claude = ReturnType<typeof creerClaudeFactice>;

async function depotSur(claude: Claude): Promise<Depot> {
  const db = (await claude.use('db')) ?? null;
  const assets = (await claude.use('assets')) ?? null;
  const absente = async (): Promise<AnnexeLue> => 'absente';
  return creerDepot({
    db,
    assets,
    lireAssetTexte: (id) => claude.lireTexte(id),
    lireAnnexe: absente,
    horloge: () => new Date('2026-12-04T10:00:00Z'),
    idOnglet: 'onglet-A',
    attendre: async () => undefined,
  });
}

// Le factice est rempli avec une v1 hors cache, puis on bascule le mode « non confirmé ».
async function avecV1(
  options: (etat: { actif: boolean; lectures: number }) => OptionsFactice,
): Promise<{ claude: Claude; depot: Depot; etat: { actif: boolean; lectures: number } }> {
  const etat = { actif: false, lectures: 0 };
  const claude = creerClaudeFactice(options(etat));
  const depot = await depotSur(claude);
  await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
  etat.actif = true;
  return { claude, depot, etat };
}

const codeDe = async (p: Promise<unknown>): Promise<string> => {
  try {
    await p;
  } catch (e) {
    if (e instanceof ErreurDepot) return e.code;
    throw e;
  }
  return 'aucune';
};

const estPointeur = (chemin: string): boolean => chemin === 'base/pointeur';
const nbUploads = (c: Claude): number => c.journal().filter((l) => l === 'assets.upload').length;
const nbSets = (c: Claude): number =>
  c.journal().filter((l) => l === 'db.set base/pointeur').length;

describe('charger strict', () => {
  it('pointeur fromCache : injoignable, aucun asset lu', async () => {
    const { claude, depot } = await avecV1((e) => ({
      fromCache: (c) => e.actif && estPointeur(c),
    }));
    const avant = claude.journal().length;
    expect(await codeDe(depot.charger())).toBe('injoignable');
    expect(
      claude
        .journal()
        .slice(avant)
        .filter((l) => l.startsWith('assets.')),
    ).toHaveLength(0);
  });

  it('pointeur hasPendingWrites : injoignable', async () => {
    const { depot } = await avecV1((e) => ({
      hasPendingWrites: (c) => e.actif && estPointeur(c),
    }));
    expect(await codeDe(depot.charger())).toBe('injoignable');
  });

  it('nominal : base confirmée', async () => {
    const { depot, etat } = await avecV1(() => ({}));
    etat.actif = false;
    expect((await depot.charger()).confirmee).toBe(true);
  });
});

describe('demarrer tolérant', () => {
  it('pointeur existant lu depuis le cache : base chargée, confirmee false, non amorcée', async () => {
    const { depot } = await avecV1((e) => ({ fromCache: (c) => e.actif && estPointeur(c) }));
    const r = await depot.demarrer();
    expect(r.amorcee).toBe(false);
    expect(r.base.confirmee).toBe(false);
    expect(r.base.seq).toBe(1);
  });
});

describe('enregistrer refuse une lecture non confirmée', () => {
  it('lecture initiale fromCache : injoignable, aucun upload, aucun set', async () => {
    const { claude, depot } = await avecV1((e) => ({
      fromCache: (c) => e.actif && estPointeur(c),
    }));
    const uploads = nbUploads(claude);
    const sets = nbSets(claude);
    expect(await codeDe(depot.enregistrer(v1, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'injoignable',
    );
    expect(nbUploads(claude)).toBe(uploads);
    expect(nbSets(claude)).toBe(sets);
  });

  it('relecture après le bail fromCache : injoignable, set jamais appelé, asset retiré', async () => {
    const { claude, depot } = await avecV1((e) => ({
      fromCache: (c) => {
        if (!e.actif || !estPointeur(c)) return false;
        e.lectures += 1;
        return e.lectures === 2;
      },
    }));
    const assets = claude.inspecter().assets.length;
    const sets = nbSets(claude);
    expect(await codeDe(depot.enregistrer(v1, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'injoignable',
    );
    expect(nbSets(claude)).toBe(sets);
    expect(claude.inspecter().assets).toHaveLength(assets);
  });

  it('relecture après le bail hasPendingWrites : injoignable, asset retiré', async () => {
    const { claude, depot } = await avecV1((e) => ({
      hasPendingWrites: (c) => {
        if (!e.actif || !estPointeur(c)) return false;
        e.lectures += 1;
        return e.lectures === 2;
      },
    }));
    const assets = claude.inspecter().assets.length;
    const sets = nbSets(claude);
    expect(await codeDe(depot.enregistrer(v1, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'injoignable',
    );
    expect(nbSets(claude)).toBe(sets);
    expect(claude.inspecter().assets).toHaveLength(assets);
  });
});

describe('restaurer', () => {
  it('relecture finale servie par le cache : écriture faite, base null', async () => {
    const { depot } = await avecV1((e) => ({
      fromCache: (c) => {
        if (!e.actif || !estPointeur(c)) return false;
        e.lectures += 1;
        // Lecture initiale et relecture du bail confirmées, relecture finale (3e) non.
        return e.lectures >= 3;
      },
    }));
    const issue = await depot.restaurer(signe, { seqAttendu: 1 });
    expect(issue.version.seq).toBe(2);
    expect(issue.base).toBeNull();
  });
});
