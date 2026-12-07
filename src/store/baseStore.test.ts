import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHEMIN_MINI } from '../../tests/fixtures/chemins';
import { ErreurDepot, MESSAGES_DEPOT } from '../base/erreurs';
import type { BaseChargee, Depot } from '../base/types';
import { lireClasseur } from '../domaine/xlsx/lecture';
import { creerClaudeFactice } from '../plateforme/factice/creerClaudeFactice';
import { baseStore } from './baseStore';

let base: BaseChargee;

beforeAll(async () => {
  const octets = new Uint8Array(readFileSync(CHEMIN_MINI));
  const classeur = await lireClasseur(octets);
  const version = {
    assetId: 'a1',
    sha256: 'a'.repeat(64),
    octets: octets.length,
    seq: 1,
    enregistreLe: '2026-12-04T10:00:00Z',
    origine: 'amorcage' as const,
  };
  base = { octets, classeur, seq: 1, seqPointeur: 1, version, precedentes: [], repli: false };
});

beforeEach(() => {
  baseStore.setState({
    etat: { statut: 'chargement' },
    depot: null,
    db: null,
    ecritureEnCours: null,
  });
});

const depotQui = (demarrer: Depot['demarrer']): Depot => ({
  demarrer,
  charger: vi.fn(),
  enregistrer: vi.fn(),
  restaurer: vi.fn(),
  lireVersion: vi.fn(() => Promise.reject(new Error('non utilisé'))),
  revenirA: vi.fn(() => Promise.reject(new Error('non utilisé'))),
  lireSeqCourant: vi.fn(() => Promise.reject(new Error('non utilisé'))),
});

async function dbFactice() {
  const claude = creerClaudeFactice();
  const db = await claude.use('db');
  if (!db) throw new Error('db factice absente');
  return db;
}

describe('baseStore', () => {
  it('démarre : pret avec index, anomalies et bienvenue', async () => {
    const db = await dbFactice();
    const depot = depotQui(async () => ({ base, amorcee: true }));
    await baseStore.getState().demarrer(depot, db);
    const e = baseStore.getState().etat;
    expect(e.statut).toBe('pret');
    if (e.statut !== 'pret') return;
    expect(e.index.lignes.length).toBe(base.classeur.lots.length);
    expect(e.bienvenue).toBe(true);
  });

  it('bienvenue déjà vue : false', async () => {
    const db = await dbFactice();
    await db.doc('app/preferences').set({ bienvenueVue: true });
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base, amorcee: false })),
      db,
    );
    const e = baseStore.getState().etat;
    expect(e.statut === 'pret' && e.bienvenue).toBe(false);
  });

  it('masquerBienvenue écrit la préférence', async () => {
    const db = await dbFactice();
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base, amorcee: true })),
      db,
    );
    await baseStore.getState().masquerBienvenue();
    const e = baseStore.getState().etat;
    expect(e.statut === 'pret' && e.bienvenue).toBe(false);
    const snap = await db.doc('app/preferences').get();
    expect(snap.data()).toEqual({ bienvenueVue: true });
  });

  it('masquerBienvenue : erreur db silencieuse', async () => {
    const db = await dbFactice();
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base, amorcee: true })),
      db,
    );
    const casse = {
      doc: () => ({ set: () => Promise.reject(new Error('lecture seule')) }),
    } as unknown as typeof db;
    baseStore.setState({ db: casse });
    await expect(baseStore.getState().masquerBienvenue()).resolves.toBeUndefined();
    const e = baseStore.getState().etat;
    expect(e.statut === 'pret' && e.bienvenue).toBe(false);
  });

  it('ErreurDepot : état erreur avec son code et son message', async () => {
    const depot = depotQui(() => Promise.reject(new ErreurDepot('base_introuvable')));
    await baseStore.getState().demarrer(depot, null);
    expect(baseStore.getState().etat).toEqual({
      statut: 'erreur',
      code: 'base_introuvable',
      message: MESSAGES_DEPOT.base_introuvable,
    });
  });

  it('erreur non typée : injoignable', async () => {
    const depot = depotQui(() => Promise.reject(new Error('boum')));
    await baseStore.getState().demarrer(depot, null);
    const e = baseStore.getState().etat;
    expect(e.statut === 'erreur' && e.code).toBe('injoignable');
  });

  it('reessayer relance demarrer avec le même dépôt', async () => {
    const demarrer = vi
      .fn<Depot['demarrer']>()
      .mockRejectedValueOnce(new Error('réseau'))
      .mockResolvedValueOnce({ base, amorcee: false });
    await baseStore.getState().demarrer(depotQui(demarrer), null);
    expect(baseStore.getState().etat.statut).toBe('erreur');
    await baseStore.getState().reessayer();
    expect(baseStore.getState().etat.statut).toBe('pret');
    expect(demarrer).toHaveBeenCalledTimes(2);
  });

  it('remplacer recalcule et garde bienvenue à false', async () => {
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base, amorcee: true })),
      await dbFactice(),
    );
    baseStore.getState().remplacer(base);
    const e = baseStore.getState().etat;
    expect(e.statut).toBe('pret');
    expect(e.statut === 'pret' && e.bienvenue).toBe(false);
  });

  it('verrou d’écriture : un seul détenteur, libération réservée au détenteur', () => {
    const s = baseStore.getState();
    expect(s.ecritureEnCours).toBeNull();
    expect(s.prendreEcriture('sortie')).toBe(true);
    expect(baseStore.getState().prendreEcriture('reception')).toBe(false);
    baseStore.getState().libererEcriture('reception');
    expect(baseStore.getState().ecritureEnCours).toBe('sortie');
    baseStore.getState().libererEcriture('sortie');
    expect(baseStore.getState().ecritureEnCours).toBeNull();
  });
});
