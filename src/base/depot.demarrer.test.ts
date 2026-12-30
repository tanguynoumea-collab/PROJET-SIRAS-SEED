import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CHEMIN_MINI } from '../../tests/fixtures/chemins';
import { miniV2Signee, octetsMiniV2 } from '../../tests/fixtures/baseV2';
import { versBase64 } from '../domaine/base/base64';
import { sha256Hex } from '../domaine/base/empreinte';
import { MESSAGES_REFUS } from '../domaine/base/signature';
import { aFullCalcOnLoad } from '../domaine/xlsx/fullCalc';
import { lireClasseurV2 } from '../domaine/xlsx/lectureV2';
import { lireTexte, ouvrirClasseur } from '../domaine/xlsx/zip';
import { creerClaudeFactice, type ClaudeFactice } from '../plateforme/factice/creerClaudeFactice';
import { CHEMIN_ANNEXE, creerLecteurAnnexe } from './annexe';
import { creerDepot } from './depot';
import { ErreurDepot } from './erreurs';
import { lirePhotoLot } from './photos';
import type { AnnexeLue, Depot } from './types';

let mini: Uint8Array;
let signe: Uint8Array;

beforeAll(async () => {
  mini = octetsMiniV2();
  signe = await miniV2Signee(mini);
});

async function depotSur(
  claude: ClaudeFactice,
  options: {
    annexe?: () => Promise<AnnexeLue>;
    idOnglet?: string;
    attendre?: (ms: number) => Promise<void>;
  } = {},
): Promise<Depot> {
  return creerDepot({
    db: (await claude.use('db')) ?? null,
    assets: (await claude.use('assets')) ?? null,
    lireAssetTexte: (id) => claude.lireTexte(id),
    lireAnnexe: options.annexe ?? (async () => ({ nom: 'SIRAS_base.xlsx', octets: signe })),
    horloge: () => new Date('2026-12-04T10:00:00Z'),
    idOnglet: options.idOnglet ?? 'onglet-A',
    attendre: options.attendre ?? (async () => undefined),
  });
}

async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ErreurDepot) return e.code;
    throw e;
  }
  return 'aucune';
}

const ecritures = (claude: ClaudeFactice): string[] =>
  claude
    .journal()
    .filter((l) => /^(assets\.upload|assets\.delete|db\.set|db\.update|db\.delete)/.test(l));

describe('demarrer', () => {
  it('sans pointeur : amorce depuis l’annexe, seq 1, fullCalcOnLoad', async () => {
    const claude = creerClaudeFactice();
    const { base, amorcee } = await (await depotSur(claude)).demarrer();
    expect(amorcee).toBe(true);
    expect(base.seq).toBe(1);
    expect(base.version.origine).toBe('amorcage');
    expect((await lireClasseurV2(base.octets)).lots.length).toBe(
      (await lireClasseurV2(mini)).lots.length,
    );
    const zip = await ouvrirClasseur(base.octets);
    expect(aFullCalcOnLoad(lireTexte(zip, 'xl/workbook.xml'))).toBe(true);
  });

  it('pointeur existant : amorcee false, annexe jamais lue', async () => {
    const claude = creerClaudeFactice();
    await (await depotSur(claude)).demarrer();
    const annexe = vi.fn(async (): Promise<AnnexeLue> => ({ nom: 'x', octets: signe }));
    const avant = ecritures(claude).length;
    const { amorcee } = await (await depotSur(claude, { annexe, idOnglet: 'B' })).demarrer();
    expect(amorcee).toBe(false);
    expect(annexe).not.toHaveBeenCalled();
    expect(ecritures(claude)).toHaveLength(avant);
  });

  it('get en panne : injoignable, aucune écriture', async () => {
    const claude = creerClaudeFactice({
      pannes: { sur: (op) => (op === 'db.get' ? { code: 'unavailable' } : null) },
    });
    expect(await code((await depotSur(claude)).demarrer())).toBe('injoignable');
    expect(ecritures(claude)).toEqual([]);
  });

  it('absence lue depuis le cache : injoignable, aucune écriture', async () => {
    const claude = creerClaudeFactice({ fromCache: () => true });
    expect(await code((await depotSur(claude)).demarrer())).toBe('injoignable');
    expect(ecritures(claude)).toEqual([]);
  });

  it('annexe absente, abîmée ou non signée : refus, aucune base créée', async () => {
    const { ErreurAnnexe } = await import('../domaine/base/annexe');
    const cas: [() => Promise<AnnexeLue>, string][] = [
      [async () => 'absente', 'annexe_absente'],
      [
        async () => {
          throw new ErreurAnnexe('illisible', 'x');
        },
        'annexe_illisible',
      ],
      [async () => ({ nom: 'x', octets: mini }), 'annexe_illisible'],
    ];
    for (const [annexe, attendu] of cas) {
      const claude = creerClaudeFactice();
      expect(await code((await depotSur(claude, { annexe })).demarrer())).toBe(attendu);
      expect(claude.inspecter().assets).toHaveLength(0);
      expect(claude.inspecter().docs['base/pointeur']).toBeUndefined();
    }
  });

  it('bail refusé : relecture toutes les 2 000 ms jusqu’à 30 000 ms puis amorcage_en_cours', async () => {
    const claude = creerClaudeFactice();
    const db = (await claude.use('db'))!;
    await db.doc('base/verrou').acquire({ holder: 'autre', ttlMs: 600_000 });
    const attendre = vi.fn(async () => undefined);
    expect(await code((await depotSur(claude, { attendre })).demarrer())).toBe('amorcage_en_cours');
    expect(attendre).toHaveBeenCalledTimes(15);
    expect(attendre).toHaveBeenCalledWith(2_000);
    expect(ecritures(claude)).toEqual([]);
  });

  it('bail refusé puis pointeur apparu : mode normal', async () => {
    const claude = creerClaudeFactice();
    const db = (await claude.use('db'))!;
    await db.doc('base/verrou').acquire({ holder: 'autre', ttlMs: 600_000 });
    // Un autre onglet termine son amorçage pendant l'attente (bail de l'autre, ici simulé).
    const autre = await depotSur(claude, { idOnglet: 'autre' });
    const attendre = vi.fn(async () => {
      if (claude.inspecter().docs['base/pointeur'] === undefined) {
        await autre.enregistrer(signe, { seqCharge: null, origine: 'amorcage' });
      }
    });
    const r = await (await depotSur(claude, { attendre })).demarrer();
    expect(r.amorcee).toBe(false);
    expect(attendre).toHaveBeenCalledTimes(1);
  });

  it('deux demarrer concurrents : un seul upload d’amorçage', async () => {
    const claude = creerClaudeFactice();
    // 15 essais : 6 s en tout, pour qu'une machine chargée laisse finir l'amorçage de l'autre onglet.
    const attendre = (): Promise<void> => new Promise((r) => setTimeout(r, 400));
    const [a, b] = await Promise.all([
      (await depotSur(claude, { idOnglet: 'A', attendre })).demarrer(),
      (await depotSur(claude, { idOnglet: 'B', attendre })).demarrer(),
    ]);
    expect([a.amorcee, b.amorcee].sort()).toEqual([false, true]);
    expect(claude.journal().filter((l) => l === 'assets.upload')).toHaveLength(1);
  });

  it('pointeur déjà posé par un autre onglet : aucun upload supplémentaire', async () => {
    const claude = creerClaudeFactice();
    const autre = await depotSur(claude, { idOnglet: 'autre' });
    await autre.enregistrer(signe, { seqCharge: null, origine: 'amorcage' });
    // fromCache true sur le premier get seulement : le premier test d'absence ne peut pas
    // se produire ici, on vérifie donc simplement qu'un pointeur présent évite tout upload.
    const avant = claude.journal().filter((l) => l === 'assets.upload').length;
    const r = await (await depotSur(claude)).demarrer();
    expect(r.amorcee).toBe(false);
    expect(claude.journal().filter((l) => l === 'assets.upload')).toHaveLength(avant);
  });
});

describe('bilingue', () => {
  it('base v2 : classeurV2 rempli, lireVersion aussi', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    const { base } = await depot.demarrer();
    expect(base.classeurV2.lots.length).toBe((await lireClasseurV2(mini)).lots.length);
    const lue = await depot.lireVersion(base.version);
    expect(lue.classeurV2.lots.length).toBe(base.classeurV2.lots.length);
  });

  it('annexe v1 : format_ancien, aucune base créée (D-09)', async () => {
    const v1 = new Uint8Array(readFileSync(CHEMIN_MINI));
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude, { annexe: async () => ({ nom: 'v1.xlsx', octets: v1 }) });
    expect(await code(depot.demarrer())).toBe('format_ancien');
    expect(ecritures(claude)).toEqual([]);
  });

  it('pointeur sur une base v1 : format_ancien, sans repli sur la version précédente v2 (D-25)', async () => {
    const claude = creerClaudeFactice();
    const assets = await claude.use('assets');
    const db = await claude.use('db');
    if (assets === null || db === null || assets === undefined || db === undefined) {
      throw new Error('capacités factices absentes');
    }
    const v1 = new Uint8Array(readFileSync(CHEMIN_MINI));
    const version = async (octets: Uint8Array, seq: number) => {
      const a = await assets.upload(new Blob([versBase64(octets)], { type: 'text/plain' }), {
        type: 'text/plain',
      });
      return {
        assetId: a.id,
        sha256: await sha256Hex(octets),
        octets: octets.length,
        seq,
        enregistreLe: '2026-12-04T10:00:00.000Z',
        origine: 'amorcage' as const,
      };
    };
    const ancienne = await version(signe, 1);
    const courante = await version(v1, 2);
    await db.doc('base/pointeur').set({ schema: 1, courant: courante, precedentes: [ancienne] });
    const avant = ecritures(claude).length;
    const depot = await depotSur(claude);
    expect(await code(depot.charger())).toBe('format_ancien');
    expect(await code(depot.demarrer())).toBe('format_ancien');
    expect(ecritures(claude).length).toBe(avant);
  });
});

describe('restaurer', () => {
  it('export signé : nouvelle version "restauration", ancienne dans precedentes', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.demarrer();
    const seqAttendu = await depot.lireSeqCourant();
    const issue = await depot.restaurer(signe, { seqAttendu });
    expect(issue.version.origine).toBe('restauration');
    expect(issue.version.seq).toBe(2);
    expect(issue.base).not.toBeNull();
    expect(issue.base?.version.seq).toBe(issue.version.seq);
    expect(issue.base?.precedentes.map((v) => v.seq)).toEqual([1]);
  });

  it('non signé ou modifié : restauration_refusee avec le message, aucun upload', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.demarrer();
    const uploads = claude.journal().filter((l) => l === 'assets.upload').length;
    try {
      await depot.restaurer(mini, { seqAttendu: await depot.lireSeqCourant() });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ErreurDepot);
      expect((e as ErreurDepot).code).toBe('restauration_refusee');
      expect((e as ErreurDepot).message).toBe(MESSAGES_REFUS.non_signe);
    }
    expect(claude.journal().filter((l) => l === 'assets.upload')).toHaveLength(uploads);
  });
});

describe('creerLecteurAnnexe', () => {
  const reponse = (statut: number, type: string, corps: string) =>
    vi.fn(
      async () => new Response(corps, { status: statut, headers: { 'content-type': type } }),
    ) as unknown as typeof fetch;

  it('404 ou HTML : absente', async () => {
    expect(await creerLecteurAnnexe(reponse(404, 'text/plain', ''), 'https://x.test/app/')()).toBe(
      'absente',
    );
    expect(await creerLecteurAnnexe(reponse(200, 'text/html', '<html>'), 'https://x.test/')()).toBe(
      'absente',
    );
  });

  it('JSON : décodé, URL relative à baseURI', async () => {
    const b64 = versBase64(signe);
    const corps = JSON.stringify({
      format: 'siras-base-v1',
      nom: 'SIRAS_base.xlsx',
      octets: signe.length,
      sha256: await sha256Hex(signe),
      b64,
    });
    const f = reponse(200, 'application/json', corps);
    const r = await creerLecteurAnnexe(f, 'https://x.test/app/index.html')();
    expect(r).not.toBe('absente');
    expect((r as { nom: string }).nom).toBe('SIRAS_base.xlsx');
    expect(f).toHaveBeenCalledWith(new URL(CHEMIN_ANNEXE, 'https://x.test/app/index.html').href, {
      cache: 'no-store',
    });
    expect(new URL(CHEMIN_ANNEXE, 'https://x.test/app/index.html').href).toBe(
      'https://x.test/app/base/SIRAS_base.json',
    );
  });
});

describe('lirePhotoLot', () => {
  it('absent -> null ; présent -> assetId ; db null -> null ; numéro bizarre sans erreur ; panne -> rejet', async () => {
    const claude = creerClaudeFactice();
    const db = (await claude.use('db'))!;
    expect(await lirePhotoLot(db, '265304')).toBeNull();
    await db.doc('photos/265304').set({ assetId: 'abc', numeroLot: '265304', ajouteLe: 'x' });
    expect(await lirePhotoLot(db, '265304')).toEqual({ assetId: 'abc' });
    expect(await lirePhotoLot(null, '265304')).toBeNull();
    expect(await lirePhotoLot(db, 'a/b é')).toBeNull();
    const enPanne = creerClaudeFactice({
      pannes: { sur: (op) => (op === 'db.get' ? { code: 'unavailable' } : null) },
    });
    // 07.1-03 (D-07) : une panne de lecture n'est plus confondue avec une photo absente.
    await expect(lirePhotoLot((await enPanne.use('db'))!, '265304')).rejects.toThrow();
  });
});
