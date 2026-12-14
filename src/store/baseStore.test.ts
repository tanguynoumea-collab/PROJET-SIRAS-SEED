import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHEMIN_MINI_V2 } from '../../tests/fixtures/chemins';
import { creerDepot } from '../base/depot';
import { ErreurDepot, MESSAGES_DEPOT } from '../base/erreurs';
import type { AnnexeLue, BaseChargee, Depot } from '../base/types';
import { lireClasseurV2 } from '../domaine/xlsx/lectureV2';
import { creerClaudeFactice } from '../plateforme/factice/creerClaudeFactice';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';

let base: BaseChargee;

beforeAll(async () => {
  const octetsV2 = new Uint8Array(readFileSync(CHEMIN_MINI_V2));
  const classeurV2 = await lireClasseurV2(octetsV2);
  const version = {
    assetId: 'a1',
    sha256: 'a'.repeat(64),
    octets: octetsV2.length,
    seq: 1,
    enregistreLe: '2026-12-04T10:00:00Z',
    origine: 'amorcage' as const,
  };
  base = {
    octets: octetsV2,
    classeurV2,
    seq: 1,
    seqPointeur: 1,
    version,
    precedentes: [],
    repli: false,
    confirmee: true,
  };
});

beforeEach(() => {
  baseStore.setState({
    etat: { statut: 'chargement' },
    depot: null,
    db: null,
    ecritureEnCours: null,
    baseARelire: false,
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
  it('démarre : pret avec la base et sa vue v2, sans index ni anomalies', async () => {
    const db = await dbFactice();
    const depot = depotQui(async () => ({ base, amorcee: true }));
    await baseStore.getState().demarrer(depot, db);
    const e = baseStore.getState().etat;
    expect(e.statut).toBe('pret');
    if (e.statut !== 'pret') return;
    expect(e.vue.lots.length).toBe(base.classeurV2?.lots.length);
    expect(e.bandeauFormat2).toBe(true);
    expect('index' in e).toBe(false);
    expect('anomalies' in e).toBe(false);
    expect('bienvenue' in e).toBe(false);
  });

  it('démarre sur une base non confirmée : prête et à relire ; confirmée : pas à relire', async () => {
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base: { ...base, confirmee: false }, amorcee: false })),
      null,
    );
    expect(baseStore.getState().etat.statut).toBe('pret');
    expect(baseStore.getState().baseARelire).toBe(true);
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base, amorcee: false })),
      null,
    );
    expect(baseStore.getState().baseARelire).toBe(false);
  });

  it('dépôt qui lève format_ancien : état erreur avec le message D-09', async () => {
    await baseStore.getState().demarrer(
      depotQui(() => Promise.reject(new ErreurDepot('format_ancien'))),
      null,
    );
    const e = baseStore.getState().etat;
    expect(e.statut === 'erreur' && e.code).toBe('format_ancien');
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

  it('remplacer recalcule la vue', async () => {
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base, amorcee: true })),
      await dbFactice(),
    );
    baseStore.getState().remplacer(base);
    const e = baseStore.getState().etat;
    expect(e.statut).toBe('pret');
    expect(e.statut === 'pret' && e.vue.lots.length).toBe(base.classeurV2?.lots.length);
  });

  it('verrou d’écriture : le geste prend le verrou et bloque une sortie', () => {
    expect(baseStore.getState().prendreEcriture('geste')).toBe(true);
    expect(baseStore.getState().prendreEcriture('sortie')).toBe(false);
    baseStore.getState().libererEcriture('geste');
    expect(baseStore.getState().ecritureEnCours).toBeNull();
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

  it('marquerARelire puis remplacer : le marqueur retombe', () => {
    baseStore.getState().marquerARelire();
    expect(baseStore.getState().baseARelire).toBe(true);
    baseStore.getState().remplacer(base);
    expect(baseStore.getState().baseARelire).toBe(false);
  });

  describe('base plus ancienne (07.1 D-05)', () => {
    const seq = (n: number, repli = false): BaseChargee => ({
      ...base,
      seq: n,
      seqPointeur: n,
      repli,
    });
    const pret = (b: BaseChargee) => baseStore.getState().remplacer(b);

    it('remplacer ignore une base de seq inférieur', () => {
      pret(seq(5));
      expect(pret(seq(4))).toBe(false);
      const e = baseStore.getState().etat;
      expect(e.statut === 'pret' && e.base.seq).toBe(5);
    });

    it('remplacer accepte seq égal ou supérieur', () => {
      pret(seq(5));
      expect(pret(seq(5))).toBe(true);
      expect(pret(seq(6))).toBe(true);
    });

    it('base en mémoire ou entrante en repli : remplacée', () => {
      pret(seq(3, true));
      expect(pret(seq(2))).toBe(true);
      pret(seq(5));
      expect(pret(seq(2, true))).toBe(true);
    });

    it("relire rend 'perimee' sans compter de relecture ; assurerBaseAJour rend 'echec'", async () => {
      pret(seq(5));
      baseStore.setState({
        depot: { ...depotQui(vi.fn()), charger: vi.fn(async () => seq(4)) },
        baseARelire: true,
      });
      const avant = baseStore.getState().relectures;
      expect(await baseStore.getState().relire()).toBe('perimee');
      expect(baseStore.getState().relectures).toBe(avant);
      expect(await baseStore.getState().assurerBaseAJour()).toBe('echec');
    });
  });

  it('verrou « restauration » : un seul détenteur', () => {
    expect(baseStore.getState().prendreEcriture('restauration')).toBe(true);
    expect(baseStore.getState().prendreEcriture('reception')).toBe(false);
  });

  describe('relire et assurerBaseAJour', () => {
    const avecCharger = (charger: Depot['charger']) =>
      baseStore.setState({ depot: { ...depotQui(vi.fn()), charger } });

    it('nominal : ok et base remplacée', async () => {
      avecCharger(async () => base);
      expect(await baseStore.getState().relire()).toBe('ok');
      expect(baseStore.getState().etat.statut).toBe('pret');
    });

    it('repli : « repli » et base repliée mise à la place', async () => {
      avecCharger(async () => ({ ...base, repli: true }));
      expect(await baseStore.getState().relire()).toBe('repli');
      const e = baseStore.getState().etat;
      expect(e.statut === 'pret' && e.base.repli).toBe(true);
    });

    it('échec : état et marqueur inchangés', async () => {
      avecCharger(() => Promise.reject(new Error('réseau')));
      baseStore.getState().marquerARelire();
      expect(await baseStore.getState().relire()).toBe('echec');
      expect(baseStore.getState().etat.statut).toBe('chargement');
      expect(baseStore.getState().baseARelire).toBe(true);
    });

    it('sans dépôt : échec', async () => {
      expect(await baseStore.getState().relire()).toBe('echec');
    });

    it('assurerBaseAJour : ne charge pas si rien à relire, relit sinon', async () => {
      const charger = vi.fn<Depot['charger']>(async () => base);
      avecCharger(charger);
      expect(await baseStore.getState().assurerBaseAJour()).toBe('ok');
      expect(charger).not.toHaveBeenCalled();
      baseStore.getState().marquerARelire();
      expect(await baseStore.getState().assurerBaseAJour()).toBe('ok');
      expect(charger).toHaveBeenCalledTimes(1);
      expect(baseStore.getState().baseARelire).toBe(false);
    });
  });

  describe('restaurations sous verrou (dépôt réel sur le factice)', () => {
    async function banc() {
      const claude = creerClaudeFactice();
      const dbF = (await claude.use('db'))!;
      const assets = (await claude.use('assets'))!;
      const absente = async (): Promise<AnnexeLue> => 'absente';
      const depot = creerDepot({
        db: dbF,
        assets,
        lireAssetTexte: (id) => claude.lireTexte(id),
        lireAnnexe: absente,
        horloge: () => new Date('2026-12-04T10:00:00Z'),
        idOnglet: 'onglet-A',
        attendre: async () => undefined,
      });
      await depot.enregistrer(base.octets, { seqCharge: null, origine: 'amorcage' });
      await baseStore.getState().demarrer(depot, dbF);
      return { claude, depot, assets };
    }

    it('accepterRepli : repart de la version affichée, origine restauration, verrou rendu', async () => {
      const { claude, depot } = await banc();
      const courant = (await depot.charger()).version;
      // Courant supprimé : la base se charge en repli sur la précédente.
      await depot.enregistrer(base.octets, { seqCharge: 1, origine: 'ecriture' });
      const pointeur = claude.inspecter().docs['base/pointeur'] as {
        courant: { assetId: string };
      };
      const assets = (await claude.use('assets'))!;
      await assets.delete(pointeur.courant.assetId);
      await baseStore.getState().relire();
      const avant = baseStore.getState().etat;
      expect(avant.statut === 'pret' && avant.base.repli).toBe(true);
      const issue = await baseStore.getState().accepterRepli();
      expect(issue.ok).toBe(true);
      const e = baseStore.getState().etat;
      expect(e.statut === 'pret' && e.base.repli).toBe(false);
      expect(e.statut === 'pret' && e.base.version.origine).toBe('restauration');
      expect(e.statut === 'pret' && e.base.version.sha256).toBe(courant.sha256);
      expect(baseStore.getState().ecritureEnCours).toBeNull();
    });

    it('accepterRepli sur base non repliée : refus sans appel au dépôt', async () => {
      const { depot } = await banc();
      const espion = vi.spyOn(depot, 'revenirA');
      const issue = await baseStore.getState().accepterRepli();
      expect(issue).toEqual({ ok: false, message: "Votre base n'est pas en version de secours." });
      expect(espion).not.toHaveBeenCalled();
    });

    it('accepterRepli avec verrou déjà pris : refus', async () => {
      await banc();
      const etat = baseStore.getState().etat;
      if (etat.statut !== 'pret') throw new Error('prête attendue');
      baseStore.setState({ etat: { ...etat, base: { ...etat.base, repli: true } } });
      baseStore.getState().prendreEcriture('reception');
      expect(await baseStore.getState().accepterRepli()).toEqual({
        ok: false,
        message: MESSAGE_ECRITURE_EN_COURS,
      });
    });

    it('revenirAVersion : base remplacée, seqAttendu = seqPointeur ; périmé : base_modifiee, verrou libéré', async () => {
      const { depot } = await banc();
      await depot.enregistrer(base.octets, { seqCharge: 1, origine: 'ecriture' });
      await baseStore.getState().relire();
      const e = baseStore.getState().etat;
      if (e.statut !== 'pret') throw new Error('prête attendue');
      const cible = e.base.precedentes[0]!;
      const espion = vi.spyOn(depot, 'revenirA');
      const ok = await baseStore.getState().revenirAVersion(cible);
      expect(ok.ok).toBe(true);
      expect(espion).toHaveBeenCalledWith(cible, { seqAttendu: e.base.seqPointeur });
      // Un autre onglet a écrit entre-temps : le seq lu est périmé.
      const apres = baseStore.getState().etat;
      if (apres.statut !== 'pret') throw new Error('prête attendue');
      const cible2 = apres.base.precedentes[0]!;
      await depot.enregistrer(base.octets, { seqCharge: apres.base.seq, origine: 'ecriture' });
      const refus = await baseStore.getState().revenirAVersion(cible2);
      expect(refus).toEqual({
        ok: false,
        message: MESSAGES_DEPOT.base_modifiee,
        code: 'base_modifiee',
      });
      expect(baseStore.getState().baseARelire).toBe(false);
      expect(baseStore.getState().ecritureEnCours).toBeNull();
    });

    it('revenirAVersion sans base ouverte : refus', async () => {
      expect((await baseStore.getState().revenirAVersion(base.version)).ok).toBe(false);
    });

    it('restaurerExport délègue au dépôt ; issue sans base : à relire, base affichée inchangée', async () => {
      const { depot } = await banc();
      const avant = baseStore.getState().etat;
      const restaurer = vi.spyOn(depot, 'restaurer').mockResolvedValue({
        version: base.version,
        base: null,
      });
      const issue = await baseStore.getState().restaurerExport(base.octets, 7);
      expect(restaurer).toHaveBeenCalledWith(base.octets, { seqAttendu: 7 });
      expect(issue.ok).toBe(true);
      expect(baseStore.getState().baseARelire).toBe(true);
      expect(baseStore.getState().etat).toBe(avant);
      expect(baseStore.getState().ecritureEnCours).toBeNull();
    });

    it('restaurerExport rejetée en issue_inconnue : à relire, code rendu', async () => {
      const { depot } = await banc();
      vi.spyOn(depot, 'restaurer').mockRejectedValue(new ErreurDepot('issue_inconnue'));
      const r = await baseStore.getState().restaurerExport(base.octets, 7);
      expect(r).toEqual({
        ok: false,
        message: MESSAGES_DEPOT.issue_inconnue,
        code: 'issue_inconnue',
      });
      expect(baseStore.getState().baseARelire).toBe(true);
    });

    it('restaurerExport rejetée avec un autre code : pas à relire, code rendu', async () => {
      const { depot } = await banc();
      vi.spyOn(depot, 'restaurer').mockRejectedValue(new ErreurDepot('base_modifiee'));
      const r = await baseStore.getState().restaurerExport(base.octets, 7);
      expect(r.ok === false && r.code).toBe('base_modifiee');
      expect(baseStore.getState().baseARelire).toBe(false);
    });

    it('revenirAVersion rejetée en issue_inconnue : à relire, code rendu', async () => {
      const { depot } = await banc();
      vi.spyOn(depot, 'revenirA').mockRejectedValue(new ErreurDepot('issue_inconnue'));
      const r = await baseStore.getState().revenirAVersion(base.version);
      expect(r.ok === false && r.code).toBe('issue_inconnue');
      expect(baseStore.getState().baseARelire).toBe(true);
    });
  });
});

describe('baseStore : compteurs de relecture et de version (04.5 C2 C7)', () => {
  const compteurs = () => {
    const s = baseStore.getState();
    return { relectures: s.relectures, versionsRemplacees: s.versionsRemplacees };
  };
  const avecCharger = (charger: Depot['charger']) =>
    baseStore.setState({ depot: { ...depotQui(vi.fn()), charger } });

  async function banc() {
    const claude = creerClaudeFactice();
    const dbF = (await claude.use('db'))!;
    const assets = (await claude.use('assets'))!;
    const absente = async (): Promise<AnnexeLue> => 'absente';
    const depot = creerDepot({
      db: dbF,
      assets,
      lireAssetTexte: (id) => claude.lireTexte(id),
      lireAnnexe: absente,
      horloge: () => new Date('2026-12-04T10:00:00Z'),
      idOnglet: 'onglet-A',
      attendre: async () => undefined,
    });
    await depot.enregistrer(base.octets, { seqCharge: null, origine: 'amorcage' });
    await baseStore.getState().demarrer(depot, dbF);
    return { depot };
  }

  it('relire : « ok » incrémente relectures ; « repli » et « echec » non', async () => {
    avecCharger(async () => base);
    const a = compteurs();
    expect(await baseStore.getState().relire()).toBe('ok');
    expect(compteurs()).toEqual({ ...a, relectures: a.relectures + 1 });
    avecCharger(async () => ({ ...base, repli: true }));
    expect(await baseStore.getState().relire()).toBe('repli');
    avecCharger(() => Promise.reject(new Error('réseau')));
    expect(await baseStore.getState().relire()).toBe('echec');
    expect(compteurs()).toEqual({ ...a, relectures: a.relectures + 1 });
  });

  it('revenirAVersion réussi avec base relue : versionsRemplacees +1 et relectures +1', async () => {
    const { depot } = await banc();
    await depot.enregistrer(base.octets, { seqCharge: 1, origine: 'ecriture' });
    await baseStore.getState().relire();
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('prête attendue');
    const a = compteurs();
    const r = await baseStore.getState().revenirAVersion(e.base.precedentes[0]!);
    expect(r.ok).toBe(true);
    expect(compteurs()).toEqual({
      relectures: a.relectures + 1,
      versionsRemplacees: a.versionsRemplacees + 1,
    });
  });

  it('restauration réussie sans base relue : versionsRemplacees +1, relectures inchangé, à relire', async () => {
    const { depot } = await banc();
    vi.spyOn(depot, 'restaurer').mockResolvedValue({ version: base.version, base: null });
    const a = compteurs();
    const r = await baseStore.getState().restaurerExport(base.octets, 1);
    expect(r.ok).toBe(true);
    expect(compteurs()).toEqual({ ...a, versionsRemplacees: a.versionsRemplacees + 1 });
    expect(baseStore.getState().baseARelire).toBe(true);
  });

  it('restauration refusée (base_modifiee, verrou occupé) : aucun compteur ne bouge', async () => {
    const { depot } = await banc();
    vi.spyOn(depot, 'restaurer').mockRejectedValue(new ErreurDepot('base_modifiee'));
    const a = compteurs();
    expect((await baseStore.getState().restaurerExport(base.octets, 1)).ok).toBe(false);
    baseStore.getState().prendreEcriture('sortie');
    expect((await baseStore.getState().restaurerExport(base.octets, 1)).ok).toBe(false);
    expect(compteurs()).toEqual(a);
  });

  it('reessayer depuis l’erreur : relectures +1 seulement sur une base prête, confirmée, hors repli (04.5 D-10)', async () => {
    const essai = async (demarrer: Depot['demarrer']) => {
      baseStore.setState({
        etat: { statut: 'erreur', code: 'injoignable', message: MESSAGES_DEPOT.injoignable },
        depot: depotQui(demarrer),
      });
      const avant = baseStore.getState().relectures;
      await baseStore.getState().reessayer();
      return baseStore.getState().relectures - avant;
    };
    expect(await essai(async () => ({ base, amorcee: false }))).toBe(1);
    expect(await essai(() => Promise.reject(new ErreurDepot('injoignable')))).toBe(0);
    expect(await essai(async () => ({ base: { ...base, repli: true }, amorcee: false }))).toBe(0);
    expect(await essai(async () => ({ base: { ...base, confirmee: false }, amorcee: false }))).toBe(
      0,
    );
  });

  it('à la libération du verrou de restauration, versionsRemplacees est déjà incrémenté', async () => {
    const { depot } = await banc();
    vi.spyOn(depot, 'restaurer').mockResolvedValue({ version: base.version, base: null });
    const avant = baseStore.getState().versionsRemplacees;
    const vus: number[] = [];
    const desabonner = baseStore.subscribe((s, prec) => {
      if (prec.ecritureEnCours === 'restauration' && s.ecritureEnCours === null) {
        vus.push(s.versionsRemplacees);
      }
    });
    await baseStore.getState().restaurerExport(base.octets, 1);
    desabonner();
    expect(vus).toEqual([avant + 1]);
  });
});

describe('baseStore : format 2', () => {
  async function baseV2(): Promise<BaseChargee> {
    const octets = new Uint8Array(readFileSync(CHEMIN_MINI_V2));
    return {
      ...base,
      octets,
      classeurV2: await lireClasseurV2(octets),
    };
  }

  it('base v2 : vue calculée', async () => {
    const v2 = await baseV2();
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base: v2, amorcee: false })),
      null,
    );
    const e = baseStore.getState().etat;
    expect(e.statut === 'pret' && e.vue.lots.length).toBe(v2.classeurV2?.lots.length);
  });

  it('bandeau : demandé si jamais vu, masqué si formatV2Vu, absent si db en panne', async () => {
    const v2 = await baseV2();
    const db = await dbFactice();
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base: v2, amorcee: false })),
      db,
    );
    let e = baseStore.getState().etat;
    expect(e.statut === 'pret' && e.bandeauFormat2).toBe(true);
    await db.doc('app/preferences').set({ formatV2Vu: true });
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base: v2, amorcee: false })),
      db,
    );
    e = baseStore.getState().etat;
    expect(e.statut === 'pret' && e.bandeauFormat2).toBe(false);
    const casse = {
      doc: () => ({ get: () => Promise.reject(new Error('panne')) }),
    } as unknown as typeof db;
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base: v2, amorcee: false })),
      casse,
    );
    e = baseStore.getState().etat;
    expect(e.statut === 'pret' && e.bandeauFormat2).toBe(false);
  });

  it('masquerBandeauFormat2 écrit les préférences ; remplacer garde la valeur', async () => {
    const v2 = await baseV2();
    const db = await dbFactice();
    await baseStore.getState().demarrer(
      depotQui(async () => ({ base: v2, amorcee: false })),
      db,
    );
    baseStore.getState().remplacer(v2);
    let e = baseStore.getState().etat;
    expect(e.statut === 'pret' && e.bandeauFormat2).toBe(true);
    await baseStore.getState().masquerBandeauFormat2();
    e = baseStore.getState().etat;
    expect(e.statut === 'pret' && e.bandeauFormat2).toBe(false);
    expect((await db.doc('app/preferences').get()).data()).toEqual({
      bienvenueVue: true,
      formatV2Vu: true,
    });
    baseStore.getState().remplacer(v2);
    e = baseStore.getState().etat;
    expect(e.statut === 'pret' && e.bandeauFormat2).toBe(false);
  });
});
