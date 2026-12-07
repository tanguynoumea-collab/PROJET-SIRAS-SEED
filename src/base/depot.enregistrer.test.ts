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
      'db.acquire base/verrou',
      'db.get base/pointeur',
      'db.set base/pointeur',
      'db.acquire base/verrou',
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

  it('les deux premiers acquire portent 30 s, le dernier 1 s (même détenteur)', async () => {
    const ttl: Array<number | undefined> = [];
    const holders = new Set<string>();
    const claude = creerClaudeFactice();
    const db = (await claude.use('db'))!;
    const espion = {
      ...db,
      doc: (chemin: string) => {
        const ref = db.doc(chemin);
        if (chemin !== 'base/verrou') return ref;
        return {
          ...ref,
          acquire: (o: { holder: string; ttlMs?: number }) => {
            ttl.push(o.ttlMs);
            holders.add(o.holder);
            return ref.acquire(o);
          },
        };
      },
    } as unknown as typeof db;
    const depot = creerDepot({
      db: espion,
      assets: (await claude.use('assets')) ?? null,
      lireAssetTexte: (id) => claude.lireTexte(id),
      lireAnnexe: async () => 'absente',
      horloge: () => new Date('2026-12-04T10:00:00Z'),
      idOnglet: 'onglet-A',
      attendre: async () => undefined,
    });
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    expect(ttl).toEqual([30_000, 30_000, 1_000]);
    expect([...holders]).toEqual(['onglet-A']);
  });

  it('renouvellement refusé avant le pointeur : verrou_occupe, set jamais appelé, asset retiré', async () => {
    let acquires = 0;
    const cible = creerClaudeFactice({ maintenant: () => 0 });
    await (await depotSur(cible)).enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    // Un autre onglet prend le bail entre le premier acquire et le renouvellement.
    const db = (await cible.use('db'))!;
    const intrus = {
      ...db,
      doc: (chemin: string) => {
        const ref = db.doc(chemin);
        if (chemin !== 'base/verrou') return ref;
        return {
          ...ref,
          acquire: async (o: { holder: string; ttlMs?: number }) => {
            acquires += 1;
            if (acquires === 2) return { acquired: false, holder: 'onglet-B' };
            return ref.acquire(o);
          },
        };
      },
    } as unknown as typeof db;
    const depot = creerDepot({
      db: intrus,
      assets: (await cible.use('assets')) ?? null,
      lireAssetTexte: (id) => cible.lireTexte(id),
      lireAnnexe: async () => 'absente',
      horloge: () => new Date('2026-12-04T10:00:00Z'),
      idOnglet: 'onglet-A',
      attendre: async () => undefined,
    });
    const avantCible = cible.inspecter();
    expect(await codeDe(depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'verrou_occupe',
    );
    const apres = cible.inspecter();
    expect(apres.assets).toEqual(avantCible.assets);
    expect(apres.docs['base/pointeur']).toEqual(avantCible.docs['base/pointeur']);
  });

  it('deux enregistrements à la suite dans le même onglet : seq +1 puis +1', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    const a = await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    const b = await depot.enregistrer(v2, { seqCharge: a.seq, origine: 'ecriture' });
    const c = await depot.enregistrer(v1, { seqCharge: b.seq, origine: 'ecriture' });
    expect([a.seq, b.seq, c.seq]).toEqual([1, 2, 3]);
  });

  it('second onglet après un succès : obtient le bail après 1 000 ms (plateforme qui raccourcit)', async () => {
    let t = 0;
    const claude = creerClaudeFactice({ maintenant: () => t });
    await (
      await depotSur(claude, 'onglet-A')
    ).enregistrer(v1, {
      seqCharge: null,
      origine: 'amorcage',
    });
    const autre = await depotSur(claude, 'onglet-B');
    expect(await codeDe(autre.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'verrou_occupe',
    );
    t += 1_001;
    const v = await autre.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    expect(v.seq).toBe(2);
  });

  it('le relâchement est protégé : sa panne ne change pas l’issue', async () => {
    let n = 0;
    const claude = creerClaudeFactice({
      pannes: {
        sur: (op) => {
          if (op !== 'db.acquire') return null;
          n += 1;
          return n === 3 ? { code: 'unavailable' } : null;
        },
      },
    });
    const v = await (
      await depotSur(claude)
    ).enregistrer(v1, {
      seqCharge: null,
      origine: 'amorcage',
    });
    expect(v.seq).toBe(1);
    expect(n).toBe(3);
  });

  it('relâchement après un échec aussi (base_modifiee)', async () => {
    const claude = await avecV1();
    const depot = await depotSur(claude);
    const avant = claude.journal().length;
    await codeDe(depot.enregistrer(v2, { seqCharge: 9, origine: 'ecriture' }));
    expect(claude.journal().slice(avant)).toEqual([
      'db.acquire base/verrou',
      'db.get base/pointeur',
      'db.acquire base/verrou',
    ]);
  });

  it('revoked est traduit en lecture_seule', async () => {
    const cible = creerClaudeFactice({
      pannes: { sur: (op) => (op === 'assets.upload' ? { code: 'revoked' } : null) },
    });
    const depot = await depotSur(cible);
    expect(await codeDe(depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' }))).toBe(
      'lecture_seule',
    );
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
    expect(N).toBeGreaterThanOrEqual(7);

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
        const code = await codeDe(
          (await depotSur(cible)).enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }),
        );
        const avantSet = cible
          .journal()
          .slice(debut)
          .every((l) => !l.startsWith('db.set'));
        // Avant set : échec certain ; la panne sur set (ou après) donne issue_inconnue.
        if (avantSet) expect(['injoignable', 'verification', 'verrou_occupe']).toContain(code);
        else expect(['issue_inconnue', 'aucune']).toContain(code);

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
    ).toBe('issue_inconnue');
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
    expect(base.seq).toBe(1);
    expect(base.seqPointeur).toBe(2);
    expect(await nbLots(base.octets)).toBe(await nbLots(v1));
  });

  it('chargement nominal : seq, seqPointeur et version.seq identiques, pas de repli', async () => {
    const claude = await avecV1();
    const base = await (await depotSur(claude)).charger();
    expect(base.repli).toBe(false);
    expect([base.seq, base.seqPointeur, base.version.seq]).toEqual([1, 1, 1]);
  });

  it('panne passagère du courant : injoignable, la précédente n’est jamais lue', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    const panne = await depotSur(claude, 'A', {
      lireAssetTexte: async () => {
        throw Object.assign(new Error('réseau'), { code: 'unavailable' });
      },
    });
    const avant = claude.journal().filter((l) => l.startsWith('lireTexte')).length;
    expect(await codeDe(panne.charger())).toBe('injoignable');
    // La surcharge ne passe pas par le factice : aucune lecture de la précédente ailleurs.
    expect(claude.journal().filter((l) => l.startsWith('lireTexte')).length).toBe(avant);
  });

  it('panne passagère injectée sur lireTexte du courant : un seul lireTexte, injoignable', async () => {
    let actif = false;
    const claude = creerClaudeFactice({
      pannes: {
        sur: (op) => (actif && op === 'lireTexte' ? { code: 'unavailable' } : null),
      },
    });
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    actif = true;
    const avant = claude.journal().length;
    expect(await codeDe(depot.charger())).toBe('injoignable');
    const lectures = claude
      .journal()
      .slice(avant)
      .filter((l) => l.startsWith('lireTexte'));
    expect(lectures).toHaveLength(1);
  });

  it('base repliée : un enregistrement « ecriture » depuis elle est refusé, sans upload', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    const v = await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    await (await claude.use('assets'))!.delete(v.assetId);
    const repli = await depot.charger();
    expect(repli.repli).toBe(true);
    const uploads = claude.journal().filter((l) => l === 'assets.upload').length;
    expect(await codeDe(depot.enregistrer(v2, { seqCharge: repli.seq, origine: 'ecriture' }))).toBe(
      'base_modifiee',
    );
    expect(claude.journal().filter((l) => l === 'assets.upload').length).toBe(uploads);
  });

  it('base64 indécodable ou classeur illisible sur le courant : candidat suivant', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    const v = await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    const abime = await depotSur(claude, 'A', {
      lireAssetTexte: async (id) =>
        id === v.assetId ? '***pas du base64***' : claude.lireTexte(id),
    });
    const base = await abime.charger();
    expect(base.repli).toBe(true);
    expect(base.seq).toBe(1);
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
