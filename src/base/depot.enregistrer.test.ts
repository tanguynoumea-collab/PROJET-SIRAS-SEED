import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../tests/fixtures/chemins';
import type { ValeurCellule } from '../domaine/modele/types';
import { ajouterLigne } from '../domaine/xlsx/ajouterLigne';
import { lireClasseur } from '../domaine/xlsx/lecture';
import {
  creerClaudeFactice,
  type ClaudeFactice,
  type OptionsFactice,
} from '../plateforme/factice/creerClaudeFactice';
import { ErreurDepot } from './erreurs';
import { creerDepot } from './depot';
import type { AnnexeLue, Depot } from './types';

let v1: Uint8Array;
let v2: Uint8Array;

beforeAll(async () => {
  v1 = new Uint8Array(readFileSync(CHEMIN_MINI));
  const classeur = await lireClasseur(v1);
  const valeurs: Record<string, ValeurCellule> = {
    'Numéro de lot': { type: 'texte', valeur: '265304' },
    Espèce: { type: 'texte', valeur: classeur.listes.especes[0]?.nomLatin ?? '' },
    'Date de réception': { type: 'date', serie: 46360 },
    'Masse brute (g)': { type: 'nombre', valeur: 1250 },
    'Masse triée (g)': { type: 'nombre', valeur: 177.11 },
  };
  v2 = (await ajouterLigne(v1, 'TabStock', valeurs)).bytes;
});

async function depotSur(
  claude: ClaudeFactice,
  idOnglet = 'onglet-A',
  surcharge: { lireAssetTexte?: (id: string) => Promise<string> } = {},
): Promise<Depot> {
  const db = (await claude.use('db')) ?? null;
  const assets = (await claude.use('assets')) ?? null;
  const absente = async (): Promise<AnnexeLue> => 'absente';
  return creerDepot({
    db,
    assets,
    lireAssetTexte: surcharge.lireAssetTexte ?? ((id) => claude.lireTexte(id)),
    lireAnnexe: absente,
    horloge: () => new Date('2026-12-04T10:00:00Z'),
    idOnglet,
    attendre: async () => undefined,
  });
}

async function avecV1(options: OptionsFactice = {}): Promise<ClaudeFactice> {
  const claude = creerClaudeFactice({ ...options, pannes: undefined });
  const depot = await depotSur(claude);
  await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
  return claude;
}

async function codeDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ErreurDepot) return e.code;
    throw e;
  }
  return 'aucune';
}

const nbLots = async (octets: Uint8Array): Promise<number> =>
  (await lireClasseur(octets)).lots.length;

describe('enregistrer', () => {
  it('base vierge : pointeur seq 1 et journal dans l’ordre', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    const v = await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    expect(v.seq).toBe(1);
    const etat = claude.inspecter();
    const p = etat.docs['base/pointeur'] as {
      schema: number;
      courant: { seq: number; origine: string };
      precedentes: unknown[];
    };
    expect(p).toMatchObject({
      schema: 1,
      courant: { seq: 1, origine: 'amorcage' },
      precedentes: [],
    });
    expect(claude.journal()).toEqual([
      'db.acquire base/verrou',
      'db.get base/pointeur',
      'assets.upload',
      `lireTexte ${v.assetId}`,
      'db.set base/pointeur',
    ]);
  });

  it('4 enregistrements : 2 précédentes, 3 assets, version 1 supprimée', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    const premiere = await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    for (let seq = 1; seq <= 3; seq++) {
      await depot.enregistrer(seq % 2 === 0 ? v1 : v2, { seqCharge: seq, origine: 'ecriture' });
    }
    const etat = claude.inspecter();
    const p = etat.docs['base/pointeur'] as { courant: { seq: number }; precedentes: unknown[] };
    expect(p.courant.seq).toBe(4);
    expect(p.precedentes).toHaveLength(2);
    expect(etat.assets.filter((a) => a.contentType === 'text/plain')).toHaveLength(3);
    expect(etat.assets.some((a) => a.id === premiere.assetId)).toBe(false);
  });

  it('séquence périmée : base_modifiee, aucun upload', async () => {
    const claude = await avecV1();
    const depot = await depotSur(claude);
    const avant = claude.inspecter().assets.length;
    expect(await codeDe(depot.enregistrer(v2, { seqCharge: 7, origine: 'ecriture' }))).toBe(
      'base_modifiee',
    );
    expect(claude.inspecter().assets).toHaveLength(avant);
  });

  it('bail tenu par un autre onglet : verrou_occupe, aucun upload', async () => {
    const claude = await avecV1();
    const autre = await depotSur(claude, 'onglet-B');
    const avant = claude.inspecter().assets.length;
    expect(await codeDe(autre.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'verrou_occupe',
    );
    expect(claude.inspecter().assets).toHaveLength(avant);
  });

  it('deux enregistrements du même onglet : renouvellement du bail', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    const v = await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    expect(v.seq).toBe(2);
  });

  it('relecture au SHA différent : verification, asset supprimé, pointeur inchangé', async () => {
    const claude = await avecV1();
    const avant = claude.inspecter();
    const depot = await depotSur(claude, 'onglet-A', {
      lireAssetTexte: async () => 'AAAA',
    });
    expect(await codeDe(depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'verification',
    );
    const apres = claude.inspecter();
    expect(apres.assets).toEqual(avant.assets);
    expect(apres.docs['base/pointeur']).toEqual(avant.docs['base/pointeur']);
  });

  it('atomicité : panne à chaque appel d’un enregistrement', async () => {
    // Référence : nombre d'appels d'un enregistrer(v2) sur une base v1.
    const ref = await avecV1();
    const avantRef = ref.compterAppels();
    await (await depotSur(ref)).enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    const N = ref.compterAppels() - avantRef;
    const ref0 = avantRef;
    console.log(`N = ${N} appels plateforme par enregistrement`);
    expect(N).toBeGreaterThanOrEqual(5);

    for (const apresEffet of [false, true]) {
      for (let n = 1; n <= N; n++) {
        const debut = ref0;
        const cible = creerClaudeFactice({
          pannes: {
            sur: (_op, appel) => (appel === debut + n ? { code: 'unavailable', apresEffet } : null),
          },
        });
        await (await depotSur(cible)).enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
        expect(cible.compterAppels()).toBe(debut);
        await codeDe(
          (await depotSur(cible)).enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }),
        );

        const repris = await (await depotSur(cible, 'onglet-neuf')).charger();
        const lots = await nbLots(repris.octets);
        expect([await nbLots(v1), await nbLots(v2)]).toContain(lots);
        if (lots === (await nbLots(v2))) {
          expect(repris.precedentes.map((x) => x.seq)).toContain(1);
        }
      }
    }
  });

  it('db.set sans accusé : l’asset téléversé n’est pas supprimé, charger rend v2', async () => {
    let actif = false;
    const piege = creerClaudeFactice({
      pannes: {
        sur: (op) => (actif && op === 'db.set' ? { code: 'unavailable', apresEffet: true } : null),
      },
    });
    await (await depotSur(piege)).enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    actif = true;
    expect(
      await codeDe((await depotSur(piege)).enregistrer(v2, { seqCharge: 1, origine: 'ecriture' })),
    ).toBe('injoignable');
    const base = await (await depotSur(piege, 'autre')).charger();
    expect(await nbLots(base.octets)).toBe(await nbLots(v2));
    expect(piege.inspecter().assets).toHaveLength(2);
  });

  it('écriture refusée (invalid_argument) : lecture_seule, sans réessai', async () => {
    const cible = creerClaudeFactice({
      pannes: { sur: (op) => (op === 'assets.upload' ? { code: 'invalid_argument' } : null) },
    });
    const depot = await depotSur(cible);
    expect(await codeDe(depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' }))).toBe(
      'lecture_seule',
    );
    expect(cible.journal().filter((l) => l === 'assets.upload')).toHaveLength(1);
  });

  it('assets null : lecture_seule', async () => {
    const claude = creerClaudeFactice({ capacites: { assets: 'null' } });
    const depot = await depotSur(claude);
    expect(await codeDe(depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' }))).toBe(
      'lecture_seule',
    );
  });
});

describe('charger', () => {
  it('courant introuvable : repli sur la précédente', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    const v = await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    const assets = (await claude.use('assets'))!;
    await assets.delete(v.assetId);
    const base = await depot.charger();
    expect(base.repli).toBe(true);
    expect(base.seq).toBe(2);
    expect(await nbLots(base.octets)).toBe(await nbLots(v1));
  });

  it('SHA faux : repli ; aucun candidat : base_introuvable', async () => {
    const claude = creerClaudeFactice();
    await (await depotSur(claude)).enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    const faux = await depotSur(claude, 'A', { lireAssetTexte: async () => 'AAAA' });
    expect(await codeDe(faux.charger())).toBe('base_introuvable');
  });

  it('pointeur absent : base_introuvable', async () => {
    const depot = await depotSur(creerClaudeFactice());
    expect(await codeDe(depot.charger())).toBe('base_introuvable');
  });

  it('SHA faux sur le courant : repli sur la précédente', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    const v = await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    const corrompu = await depotSur(claude, 'A', {
      lireAssetTexte: async (id) => (id === v.assetId ? 'AAAA' : claude.lireTexte(id)),
    });
    const base = await corrompu.charger();
    expect(base.repli).toBe(true);
  });
});
