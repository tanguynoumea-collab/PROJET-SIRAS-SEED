// Écritures concurrentes sur le dépôt : file interne, bail expiré pendant l'envoi, restauration
// pendant un enregistrement, retour à une version gardée (DATA-002, DATA-003, ARCH-001, D-06 à D-08).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../tests/fixtures/chemins';
import { sha256Hex } from '../domaine/base/empreinte';
import { preparerExport } from '../domaine/base/signature';
import type { ValeurCellule } from '../domaine/modele/types';
import { ajouterLigne } from '../domaine/xlsx/ajouterLigne';
import { lireClasseur } from '../domaine/xlsx/lecture';
import {
  creerClaudeFactice,
  type ClaudeFactice,
  type OptionsFactice,
} from '../plateforme/factice/creerClaudeFactice';
import { creerDepot } from './depot';
import { ErreurDepot } from './erreurs';
import type { AnnexeLue, Depot, Pointeur } from './types';

let v1: Uint8Array;
let v2: Uint8Array;
let signe: Uint8Array;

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
  signe = (await preparerExport(v1, new Date('2026-12-04T09:00:00Z'))).octets;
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
  const claude = creerClaudeFactice(options);
  await (await depotSur(claude)).enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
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

const pointeurDe = (claude: ClaudeFactice): Pointeur =>
  claude.inspecter().docs['base/pointeur'] as Pointeur;
const nbLots = async (octets: Uint8Array): Promise<number> =>
  (await lireClasseur(octets)).lots.length;

describe('file d’écriture interne', () => {
  it('deux enregistrer sans attendre : l’un après l’autre, le second est refusé base_modifiee', async () => {
    const claude = await avecV1();
    const depot = await depotSur(claude);
    const debut = claude.journal().length;
    const a = codeDe(depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }));
    const b = codeDe(depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }));
    expect([await a, await b]).toEqual(['aucune', 'base_modifiee']);
    const journal = claude.journal().slice(debut);
    const set = journal.indexOf('db.set base/pointeur');
    const acquires = journal
      .map((l, i) => (l === 'db.acquire base/verrou' ? i : -1))
      .filter((i) => i >= 0);
    // Le premier acquire de la seconde écriture vient après le set de la première.
    expect(acquires.find((i) => i > set)).toBeGreaterThan(set);
    expect(journal.filter((l) => l === 'db.set base/pointeur')).toHaveLength(1);
    expect(pointeurDe(claude).courant.seq).toBe(2);
  });

  it('le rejet d’une écriture ne bloque pas la suivante', async () => {
    const claude = await avecV1();
    const depot = await depotSur(claude);
    const a = codeDe(depot.enregistrer(v2, { seqCharge: 9, origine: 'ecriture' }));
    const b = codeDe(depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }));
    expect([await a, await b]).toEqual(['base_modifiee', 'aucune']);
  });
});

describe('bail expiré pendant l’envoi', () => {
  it('relecture du pointeur après le renouvellement : base_modifiee, set jamais appelé, asset retiré', async () => {
    let t = 0;
    const claude = creerClaudeFactice({ maintenant: () => t });
    await (
      await depotSur(claude, 'onglet-A')
    ).enregistrer(v1, {
      seqCharge: null,
      origine: 'amorcage',
    });
    t += 5_000;
    const depotB = await depotSur(claude, 'onglet-B');
    let vB: Awaited<ReturnType<Depot['enregistrer']>> | null = null;
    const depotA = await depotSur(claude, 'onglet-A', {
      // Pendant la vérification de A : le bail de A expire, B écrit, puis A reprend la main.
      lireAssetTexte: async (id) => {
        t += 31_000;
        vB = await depotB.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
        t += 2_000;
        return claude.lireTexte(id);
      },
    });
    const avantAssets = claude.inspecter().assets.length;
    expect(await codeDe(depotA.enregistrer(v1, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'base_modifiee',
    );
    const journal = claude.journal();
    expect(journal.filter((l) => l === 'db.set base/pointeur')).toHaveLength(2);
    expect(vB).not.toBeNull();
    const p = pointeurDe(claude);
    expect(p.courant.seq).toBe(2);
    expect(p.courant.assetId).toBe(vB!.assetId);
    // L'asset de A est retiré : seul celui de B s'est ajouté.
    expect(claude.inspecter().assets).toHaveLength(avantAssets + 1);
  });
});

describe('restauration et enregistrement concurrents', () => {
  it('écriture lancée d’abord : elle aboutit, la restauration est refusée base_modifiee', async () => {
    const claude = await avecV1();
    const depot = await depotSur(claude);
    const seq = await depot.lireSeqCourant();
    expect(seq).toBe(1);
    const ecriture = codeDe(depot.enregistrer(v2, { seqCharge: seq, origine: 'ecriture' }));
    const restauration = codeDe(depot.restaurer(signe, { seqAttendu: seq }));
    expect([await ecriture, await restauration]).toEqual(['aucune', 'base_modifiee']);
    expect(await nbLots((await depot.charger()).octets)).toBe(await nbLots(v2));
  });

  it('restauration lancée d’abord : elle aboutit, l’écriture est refusée base_modifiee', async () => {
    const claude = await avecV1();
    const depot = await depotSur(claude);
    const seq = await depot.lireSeqCourant();
    const restauration = codeDe(depot.restaurer(signe, { seqAttendu: seq }));
    const ecriture = codeDe(depot.enregistrer(v2, { seqCharge: seq, origine: 'ecriture' }));
    expect([await restauration, await ecriture]).toEqual(['aucune', 'base_modifiee']);
    expect(pointeurDe(claude).courant.origine).toBe('restauration');
  });

  it('seqAttendu périmé : base_modifiee, aucun upload', async () => {
    const claude = await avecV1();
    const depot = await depotSur(claude);
    const uploads = claude.journal().filter((l) => l === 'assets.upload').length;
    expect(await codeDe(depot.restaurer(signe, { seqAttendu: 7 }))).toBe('base_modifiee');
    expect(claude.journal().filter((l) => l === 'assets.upload')).toHaveLength(uploads);
  });

  it('relecture ratée après la restauration : écriture faite, base = null', async () => {
    const claude = creerClaudeFactice();
    let appels = 0;
    const depot = await depotSur(claude, 'onglet-A', {
      lireAssetTexte: async (id) => {
        appels += 1;
        // 1re lecture : vérification de l'envoi ; ensuite : panne passagère.
        if (appels > 1) throw Object.assign(new Error('réseau'), { code: 'unavailable' });
        return claude.lireTexte(id);
      },
    });
    const issue = await depot.restaurer(signe, { seqAttendu: null });
    expect(issue.version.seq).toBe(1);
    expect(issue.base).toBeNull();
  });
});

describe('lireSeqCourant', () => {
  it('pointeur absent : null ; présent : seq du courant', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    expect(await depot.lireSeqCourant()).toBeNull();
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    expect(await depot.lireSeqCourant()).toBe(1);
  });

  it('get en panne : injoignable', async () => {
    const claude = creerClaudeFactice({
      pannes: { sur: (op) => (op === 'db.get' ? { code: 'unavailable' } : null) },
    });
    expect(await codeDe((await depotSur(claude)).lireSeqCourant())).toBe('injoignable');
  });
});

describe('lireVersion', () => {
  async function avecDeuxVersions() {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    return { claude, depot, precedente: pointeurDe(claude).precedentes[0]! };
  }

  it('relit une version gardée, sha vérifié', async () => {
    const { depot, precedente } = await avecDeuxVersions();
    const lue = await depot.lireVersion(precedente);
    expect(lue.version).toEqual(precedente);
    expect(await sha256Hex(lue.octets)).toBe(precedente.sha256);
    expect(lue.classeur.lots.length).toBe(await nbLots(v1));
  });

  it('asset absent ou empreinte fausse : version_illisible', async () => {
    const { claude, depot, precedente } = await avecDeuxVersions();
    expect(await codeDe(depot.lireVersion({ ...precedente, sha256: 'a'.repeat(64) }))).toBe(
      'version_illisible',
    );
    await (await claude.use('assets'))!.delete(precedente.assetId);
    expect(await codeDe(depot.lireVersion(precedente))).toBe('version_illisible');
  });

  it('panne passagère : injoignable', async () => {
    const { claude, precedente } = await avecDeuxVersions();
    const panne = await depotSur(claude, 'A', {
      lireAssetTexte: async () => {
        throw Object.assign(new Error('réseau'), { code: 'unavailable' });
      },
    });
    expect(await codeDe(panne.lireVersion(precedente))).toBe('injoignable');
  });
});

describe('revenir à une version gardée', () => {
  it('nouveau courant "restauration" avec le sha de la précédente et un nouvel asset', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    const avant = pointeurDe(claude);
    const cible = avant.precedentes[0]!;
    const issue = await depot.revenirA(cible, { seqAttendu: 2 });
    const apres = pointeurDe(claude);
    expect(apres.courant.seq).toBe(3);
    expect(apres.courant.origine).toBe('restauration');
    expect(apres.courant.sha256).toBe(cible.sha256);
    expect(apres.courant.assetId).not.toBe(cible.assetId);
    // L'ancien courant reste récupérable à son tour.
    expect(apres.precedentes[0]).toEqual(avant.courant);
    expect(issue.version).toEqual(apres.courant);
    expect(issue.base?.version.seq).toBe(3);
    expect(await nbLots(issue.base!.octets)).toBe(await nbLots(v1));
  });

  it('seqAttendu périmé : base_modifiee, rien d’écrit', async () => {
    const claude = creerClaudeFactice();
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    const cible = pointeurDe(claude).precedentes[0]!;
    const uploads = claude.journal().filter((l) => l === 'assets.upload').length;
    expect(await codeDe(depot.revenirA(cible, { seqAttendu: 1 }))).toBe('base_modifiee');
    expect(claude.journal().filter((l) => l === 'assets.upload')).toHaveLength(uploads);
    expect(pointeurDe(claude).courant.seq).toBe(2);
  });
});

describe('issue inconnue après set', () => {
  it('db.set sans effet : issue_inconnue aussi, asset conservé', async () => {
    let actif = false;
    const claude = creerClaudeFactice({
      pannes: {
        sur: (op) => (actif && op === 'db.set' ? { code: 'unavailable', apresEffet: false } : null),
      },
    });
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    actif = true;
    expect(await codeDe(depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'issue_inconnue',
    );
    expect(claude.inspecter().assets).toHaveLength(2);
  });

  it('db.set refusé not_granted : lecture_seule', async () => {
    let actif = false;
    const claude = creerClaudeFactice({
      pannes: { sur: (op) => (actif && op === 'db.set' ? { code: 'not_granted' } : null) },
    });
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    actif = true;
    expect(await codeDe(depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'lecture_seule',
    );
  });

  it('seconde lecture du pointeur en panne : échec certain, asset retiré, pointeur inchangé', async () => {
    let actif = false;
    let gets = 0;
    const claude = creerClaudeFactice({
      pannes: {
        sur: (op) => {
          if (!actif || op !== 'db.get') return null;
          gets += 1;
          return gets === 2 ? { code: 'unavailable' } : null;
        },
      },
    });
    const depot = await depotSur(claude);
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    actif = true;
    const avant = claude.inspecter();
    expect(await codeDe(depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' }))).toBe(
      'injoignable',
    );
    const apres = claude.inspecter();
    expect(apres.assets).toEqual(avant.assets);
    expect(apres.docs['base/pointeur']).toEqual(avant.docs['base/pointeur']);
  });
});
