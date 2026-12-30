import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { miniV2Signee } from '../../tests/fixtures/baseV2';
import { creerDepot } from '../base/depot';
import { ErreurDepot, MESSAGE_BASE_EN_REPLI } from '../base/erreurs';
import type { AnnexeLue, BaseChargee, Depot } from '../base/types';
import { isoDepuisSerie, serieDuJourLocal } from '../domaine/dates/serie';
import { creerClaudeFactice } from '../plateforme/factice/creerClaudeFactice';
import type { EtatCapacite, NomCapacite, Plateforme } from '../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import {
  creerGesteStore,
  gesteEnAttente,
  MESSAGE_CONFIRMER_ANNULATION,
  MESSAGE_LOT_DEPLACE,
} from './gesteStore';
import type { GesteEtat } from './gesteStore';
import { RAISON_BASE } from './messages';
import { MESSAGE_BASE_A_RELIRE } from './sortiesStore';

const MAINTENANT = new Date(2026, 11, 7, 9, 0);
/** Lot À trier de la mini base v2 (ligne 10). */
const LIGNE_A_TRIER = 10;
const ID_A_TRIER = 'TST-260109';
/** Lot clôturé (Éliminé) de la mini base v2 : annulation de clôture. */
const LIGNE_CLOTURE = 13;

let mini: Uint8Array;
beforeAll(async () => {
  mini = await miniV2Signee();
});
afterEach(() => {
  baseStore.setState({ ecritureEnCours: null });
  vi.restoreAllMocks();
});
beforeEach(() => {
  // 07.1 D-05 : une base plus ancienne n'est plus remplacée, l'état d'un test précédent est écarté.
  baseStore.setState({ etat: { statut: 'chargement' }, ecritureEnCours: null });
});

function plateformeDe(sans: readonly NomCapacite[] = []): Plateforme {
  const noms: NomCapacite[] = ['sample', 'assets', 'db', 'downloads'];
  const capacites = Object.fromEntries(
    noms.map((nom): [NomCapacite, EtatCapacite] => [
      nom,
      { nom, statut: sans.includes(nom) ? 'absente' : 'disponible' },
    ]),
  ) as Plateforme['capacites'];
  return {
    mode: 'factice',
    capacites,
    sample: null,
    assets: null,
    db: null,
    downloads: null,
    lireAssetTexte: null,
    lireAssetBlob: null,
    limitesSample: null,
  };
}

async function creerBanc(sans: readonly NomCapacite[] = []) {
  const claude = creerClaudeFactice({ maintenant: () => MAINTENANT.getTime() });
  const db = (await claude.use('db'))!;
  const assets = (await claude.use('assets'))!;
  const absente = async (): Promise<AnnexeLue> => 'absente';
  const depot: Depot = creerDepot({
    db,
    assets,
    lireAssetTexte: (id) => claude.lireTexte(id),
    lireAnnexe: absente,
    horloge: () => MAINTENANT,
    idOnglet: 'onglet-A',
    attendre: async () => undefined,
  });
  await depot.enregistrer(mini, { seqCharge: null, origine: 'amorcage' });
  const base = await depot.charger();
  baseStore.setState({ depot, ecritureEnCours: null });
  baseStore.getState().remplacer(base);
  const store = creerGesteStore();
  store.getState().demarrer({ plateforme: plateformeDe(sans), horloge: () => MAINTENANT });
  const vue = () => {
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret' || !e.vue) throw new Error('vue attendue');
    return e.vue;
  };
  return { store, depot, base, vue };
}

type Banc = Awaited<ReturnType<typeof creerBanc>>;

function ouvrirTri(b: Banc, masse = '150'): void {
  b.store.getState().ouvrir('tri', LIGNE_A_TRIER);
  b.store.getState().modifier({ masseTexte: masse });
}

describe('gesteStore : état, ouverture et formulaire', () => {
  it('état initial : aucun geste, rien en cours, permission refusée avant demarrer', () => {
    const store = creerGesteStore();
    const s = store.getState();
    expect(s.geste).toBeNull();
    expect(s.enregistrementEnCours).toBe(false);
    expect(s.bloqueJusquaRelecture).toBe(false);
    expect(s.dernierResultat).toBeNull();
    expect(s.permission()).toEqual({
      permis: false,
      raison: "Votre base n'est pas encore ouverte.",
    });
  });

  it('permission : permise avec db et assets, refusée sans capacité ou sans base prête', async () => {
    const b = await creerBanc();
    expect(b.store.getState().permission()).toEqual({ permis: true, raison: null });
    const sans = await creerBanc(['assets']);
    expect(sans.store.getState().permission().permis).toBe(false);
    baseStore.setState({ etat: { statut: 'chargement' } });
    expect(b.store.getState().permission().permis).toBe(false);
  });

  it('ouvrir pose le geste, un formulaire à la date du jour ; un autre geste remplace le premier', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir('tri', LIGNE_A_TRIER);
    b.store.getState().modifier({ masseTexte: '12' });
    expect(b.store.getState().geste).toEqual({ type: 'tri', ligne: LIGNE_A_TRIER });
    expect(b.store.getState().formulaire).toEqual({
      masseTexte: '12',
      dateIso: isoDepuisSerie(serieDuJourLocal(MAINTENANT)),
      cloture: '',
      motif: '',
      destination: '',
      typeTest: 'comptage',
      valeurTexte: '',
      confirmation: false,
    });
    b.store.getState().ouvrir('test', 2);
    expect(b.store.getState().geste).toEqual({ type: 'test', ligne: 2 });
    expect(b.store.getState().formulaire.masseTexte).toBe('');
    expect(b.store.getState().dernierResultat).toBeNull();
  });

  it('modifier la clôture remet motif et destination à vide ; toute modification défait la confirmation', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir('cloture', 2);
    b.store.getState().modifier({ cloture: 'Éliminé' });
    b.store.getState().modifier({ motif: 'Moisi', destination: 'X' });
    b.store.getState().modifier({ cloture: 'Fusionné' });
    expect(b.store.getState().formulaire).toMatchObject({ motif: '', destination: '' });
    b.store.getState().modifier({ confirmation: true });
    expect(b.store.getState().formulaire.confirmation).toBe(true);
    b.store.getState().modifier({ motif: 'autre' });
    expect(b.store.getState().formulaire.confirmation).toBe(false);
  });

  it('fermer vide le geste, sauf pendant un enregistrement', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    b.store.setState({ enregistrementEnCours: true });
    b.store.getState().fermer();
    expect(b.store.getState().geste).not.toBeNull();
    b.store.setState({ enregistrementEnCours: false });
    b.store.getState().fermer();
    expect(b.store.getState().geste).toBeNull();
  });
});

describe('gesteStore : contrôle en direct', () => {
  it('controler : null sans geste, sans base prête ou si le lot a disparu', async () => {
    const b = await creerBanc();
    expect(b.store.getState().controler()).toBeNull();
    b.store.getState().ouvrir('tri', 99999);
    expect(b.store.getState().controler()).toBeNull();
    ouvrirTri(b);
    baseStore.setState({ etat: { statut: 'chargement' } });
    expect(b.store.getState().controler()).toBeNull();
  });

  it('controler : contrôle du tri avec l’identifiant exact du lot', async () => {
    const b = await creerBanc();
    ouvrirTri(b, '150');
    const r = b.store.getState().controler();
    expect(r?.pret).toBe(true);
    expect(r?.lot?.lot.identifiant).toBe(ID_A_TRIER);
    b.store.getState().modifier({ masseTexte: '' });
    expect(b.store.getState().controler()?.pret).toBe(false);
  });
});

describe('gesteStore : valider', () => {
  it('tri valide : verrou pris puis libéré, base relue, geste fermé, résultat de succès', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    const promesse = b.store.getState().valider();
    expect(b.store.getState().enregistrementEnCours).toBe(true);
    const issue = await promesse;
    expect(issue?.type).toBe('enregistree');
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    const s = b.store.getState();
    expect(s.enregistrementEnCours).toBe(false);
    expect(s.geste).toBeNull();
    expect(s.dernierResultat).toMatchObject({
      type: 'succes',
      ligne: LIGNE_A_TRIER,
      message: `Tri enregistré pour le lot ${ID_A_TRIER} : 150 g triés.`,
    });
    expect(b.vue().parLigne.get(LIGNE_A_TRIER)?.statut).toBe('Disponible');
  });

  it('aucun affichage optimiste : la base reste inchangée tant que l’écriture n’est pas finie', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    const promesse = b.store.getState().valider();
    expect(b.vue().parLigne.get(LIGNE_A_TRIER)?.statut).toBe('À trier');
    await promesse;
  });

  it('annulation de clôture sans confirmation : refus local, aucune écriture', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir('annulation_cloture', LIGNE_CLOTURE);
    const espion = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toMatchObject({
      type: 'refus',
      message: MESSAGE_CONFIRMER_ANNULATION,
    });
    expect(espion).not.toHaveBeenCalled();
    expect(b.store.getState().geste).not.toBeNull();
  });

  it('refus de contrôle : panneau laissé ouvert, message rendu, verrou libéré', async () => {
    const b = await creerBanc();
    ouvrirTri(b, '');
    const issue = await b.store.getState().valider();
    expect(issue?.type).toBe('refusee');
    expect(b.store.getState().geste).not.toBeNull();
    expect(b.store.getState().dernierResultat?.type).toBe('refus');
    expect(baseStore.getState().ecritureEnCours).toBeNull();
  });

  it('verrou tenu par une sortie : refus, aucune écriture', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    baseStore.setState({ ecritureEnCours: 'sortie' });
    const espion = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toMatchObject({
      type: 'refus',
      message: MESSAGE_ECRITURE_EN_COURS,
    });
    expect(espion).not.toHaveBeenCalled();
    expect(baseStore.getState().ecritureEnCours).toBe('sortie');
  });

  it('base en lecture seule (repli) : refus avec la raison, jamais permis par défaut', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base attendue prête');
    baseStore.setState({ etat: { ...e, base: { ...e.base, repli: true } } });
    const espion = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toMatchObject({
      type: 'refus',
      message: MESSAGE_BASE_EN_REPLI,
    });
    expect(espion).not.toHaveBeenCalled();
  });

  it('base relue en repli à assurerBaseAJour : refus, aucune écriture', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    baseStore.getState().marquerARelire();
    const reel = await b.depot.charger();
    vi.spyOn(b.depot, 'charger').mockResolvedValueOnce({ ...reel, repli: true });
    const espion = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toMatchObject({
      type: 'refus',
      message: MESSAGE_BASE_EN_REPLI,
    });
    expect(espion).not.toHaveBeenCalled();
    expect(baseStore.getState().ecritureEnCours).toBeNull();
  });

  it('double appel simultané : le second est refusé', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    const premier = b.store.getState().valider();
    expect(await b.store.getState().valider()).toBeNull();
    expect((await premier)?.type).toBe('enregistree');
  });
});

describe('gesteStore : issue incertaine', () => {
  it('bloque tout nouveau geste jusqu’à une relecture réussie', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    vi.spyOn(b.depot, 'enregistrer').mockRejectedValueOnce(new ErreurDepot('issue_inconnue'));
    vi.spyOn(b.depot, 'charger').mockRejectedValueOnce(new Error('réseau'));
    const issue = await b.store.getState().valider();
    expect(issue).toMatchObject({ type: 'incertaine' });
    expect(baseStore.getState().baseARelire).toBe(true);
    expect(b.store.getState().bloqueJusquaRelecture).toBe(true);

    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toMatchObject({
      type: 'refus',
      message: MESSAGE_BASE_A_RELIRE,
    });

    // Une relecture réussie, d'où qu'elle vienne, lève le blocage.
    expect(await baseStore.getState().relire()).toBe('ok');
    expect(b.store.getState().bloqueJusquaRelecture).toBe(false);
    expect(b.store.getState().messageIncertain).toBeNull();
  });

  it('relireBase : en repli, reste bloqué ; réussie, lève le blocage', async () => {
    const b = await creerBanc();
    b.store.setState({ bloqueJusquaRelecture: true, messageIncertain: 'Résultat inconnu.' });
    const reel = await b.depot.charger();
    vi.spyOn(b.depot, 'charger').mockResolvedValueOnce({ ...reel, repli: true });
    await b.store.getState().relireBase();
    expect(b.store.getState().bloqueJusquaRelecture).toBe(true);
    await b.store.getState().relireBase();
    expect(b.store.getState().bloqueJusquaRelecture).toBe(false);
  });
});

describe('gesteStore : préparation en échec et relecture périmée (07.1 D-05, D-06)', () => {
  it('base illisible : refus affiché, verrou libéré, jamais de rejet', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base prête attendue');
    baseStore.setState({
      etat: { ...e, base: { ...e.base, octets: new Uint8Array([1, 2, 3]) } },
    });
    expect(await b.store.getState().valider()).toBeNull();
    const s = b.store.getState();
    expect(s.dernierResultat?.type).toBe('refus');
    const message = s.dernierResultat?.type === 'refus' ? s.dernierResultat.message : '';
    expect(message.startsWith("Le geste n'a pas pu être préparé : ")).toBe(true);
    expect(message.endsWith('Réessayez.')).toBe(true);
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    expect(s.enregistrementEnCours).toBe(false);
    expect(s.bloqueJusquaRelecture).toBe(false);
  });

  it('relireBase périmée : le blocage reste', async () => {
    const b = await creerBanc();
    b.store.setState({ bloqueJusquaRelecture: true, messageIncertain: 'Résultat inconnu.' });
    const reel = await b.depot.charger();
    vi.spyOn(b.depot, 'charger').mockResolvedValueOnce({ ...reel, seq: reel.seq - 1 });
    await b.store.getState().relireBase();
    expect(b.store.getState().bloqueJusquaRelecture).toBe(true);
  });
});

/** Écriture retenue jusqu'à `finir` ; elle échoue alors avec ce code, ou réussit sans code. */
function retenirEcriture(b: Banc, code?: 'verrou_occupe' | 'issue_inconnue') {
  const reel = b.depot.enregistrer.bind(b.depot);
  let finir!: () => void;
  const porte = new Promise<void>((resoudre) => (finir = resoudre));
  const envoi = vi.spyOn(b.depot, 'enregistrer').mockImplementationOnce(async (...args) => {
    await porte;
    if (code !== undefined) throw new ErreurDepot(code);
    return reel(...args);
  });
  return { finir, envoi };
}

/** Les états où un écran verrait une saisie ouverte, plus d'écriture, et aucun résultat. */
function guetterTrou(b: Banc): () => GesteEtat[] {
  const trous: GesteEtat[] = [];
  b.store.subscribe((s) => {
    if (!s.enregistrementEnCours && s.geste !== null && s.dernierResultat === null) trous.push(s);
  });
  return () => trous;
}

/** La même base, les lots de ces deux lignes échangés. */
function lotsEchanges(base: BaseChargee, l1: number, l2: number): BaseChargee {
  const lots = base.classeurV2.lots;
  const contenu = (ligne: number) => lots.find((l) => l.ligne === ligne)!;
  return {
    ...base,
    classeurV2: {
      ...base.classeurV2,
      lots: lots.map((l) =>
        l.ligne === l1
          ? { ...contenu(l2), ligne: l1 }
          : l.ligne === l2
            ? { ...contenu(l1), ligne: l2 }
            : l,
      ),
    },
  };
}

function sansLigne(base: BaseChargee, ligne: number): BaseChargee {
  return {
    ...base,
    classeurV2: {
      ...base.classeurV2,
      lots: base.classeurV2.lots.filter((l) => l.ligne !== ligne),
    },
  };
}

/** Un test de comptage refusé une première fois (verrou occupé) sur le lot À trier. */
async function refuserTest(b: Banc) {
  b.store.getState().ouvrir('test', LIGNE_A_TRIER);
  b.store.getState().modifier({ valeurTexte: '70' });
  const envoi = vi
    .spyOn(b.depot, 'enregistrer')
    .mockRejectedValueOnce(new ErreurDepot('verrou_occupe'));
  expect((await b.store.getState().valider())?.type).toBe('refusee');
  envoi.mockClear();
  return envoi;
}

describe('gesteStore : fin d’écriture et résultat ensemble (10.1 D-03)', () => {
  it('refus : jamais un état sans écriture ni résultat, geste ouvert', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    const trous = guetterTrou(b);
    const { finir } = retenirEcriture(b, 'verrou_occupe');
    const promesse = b.store.getState().valider();
    finir();
    expect((await promesse)?.type).toBe('refusee');
    expect(trous()).toEqual([]);
    expect(b.store.getState().enregistrementEnCours).toBe(false);
    expect(gesteEnAttente(b.store.getState())).toBe(true);
    expect(b.store.getState().formulaire.masseTexte).toBe('150');
  });

  it('issue incertaine et échec de préparation : pareil', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    const trous = guetterTrou(b);
    const { finir } = retenirEcriture(b, 'issue_inconnue');
    vi.spyOn(b.depot, 'charger').mockRejectedValueOnce(new Error('réseau'));
    const promesse = b.store.getState().valider();
    finir();
    expect((await promesse)?.type).toBe('incertaine');
    expect(trous()).toEqual([]);
    expect(b.store.getState().enregistrementEnCours).toBe(false);
    expect(gesteEnAttente(b.store.getState())).toBe(true);

    const c = await creerBanc();
    ouvrirTri(c);
    const trousC = guetterTrou(c);
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base prête attendue');
    baseStore.setState({
      etat: { ...e, base: { ...e.base, octets: new Uint8Array([1, 2, 3]) } },
    });
    expect(await c.store.getState().valider()).toBeNull();
    expect(trousC()).toEqual([]);
    expect(c.store.getState().enregistrementEnCours).toBe(false);
    expect(gesteEnAttente(c.store.getState())).toBe(true);
  });

  it('exception de l’exécuteur : relancée, l’écriture n’est plus en cours', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    const { remplacer } = baseStore.getState();
    baseStore.setState({
      remplacer: () => {
        throw new Error('panne');
      },
    });
    try {
      await expect(b.store.getState().valider()).rejects.toThrow('panne');
    } finally {
      baseStore.setState({ remplacer });
    }
    expect(b.store.getState().enregistrementEnCours).toBe(false);
  });

  it('second envoi pendant une écriture : refusé, l’écriture reste en cours', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    const { finir } = retenirEcriture(b);
    const premier = b.store.getState().valider();
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().enregistrementEnCours).toBe(true);
    finir();
    expect((await premier)?.type).toBe('enregistree');
    expect(b.store.getState().enregistrementEnCours).toBe(false);
  });

  it('nouvel essai : l’ancien refus part avec le début de l’écriture', async () => {
    const b = await creerBanc();
    await refuserTest(b);
    const resultats: unknown[] = [];
    b.store.subscribe((s) => {
      if (s.enregistrementEnCours) resultats.push(s.dernierResultat);
    });
    expect((await b.store.getState().valider())?.type).toBe('enregistree');
    expect(resultats.length).toBeGreaterThan(0);
    expect(resultats.every((r) => r === null)).toBe(true);
  });
});

describe('gesteStore : un geste gardé ne s’écrit jamais sur un autre lot (10.1)', () => {
  it('base réordonnée par la relecture d’avant écriture : refus, rien d’écrit, saisie gardée', async () => {
    const b = await creerBanc();
    const envoi = await refuserTest(b);
    baseStore.getState().marquerARelire();
    vi.spyOn(b.depot, 'charger').mockResolvedValueOnce(lotsEchanges(b.base, LIGNE_A_TRIER, 2));
    expect(await b.store.getState().valider()).toMatchObject({
      type: 'refusee',
      code: 'ligne_introuvable',
    });
    expect(envoi).not.toHaveBeenCalled();
    const s = b.store.getState();
    expect(s.dernierResultat).toEqual({
      type: 'refus',
      message: MESSAGE_LOT_DEPLACE,
      ligne: LIGNE_A_TRIER,
    });
    expect(s.geste).toEqual({ type: 'test', ligne: LIGNE_A_TRIER });
    expect(s.lotGeste).toBe(ID_A_TRIER);
    expect(s.formulaire.valeurTexte).toBe('70');
  });

  it.each([
    ['réordonnée', (base: BaseChargee) => lotsEchanges(base, LIGNE_A_TRIER, 2)],
    ['sans cette ligne', (base: BaseChargee) => sansLigne(base, LIGNE_A_TRIER)],
  ])('base affichée %s : refus, rien d’écrit, saisie gardée', async (_, changer) => {
    const b = await creerBanc();
    const envoi = await refuserTest(b);
    baseStore.getState().remplacer(changer(b.base));
    expect(b.store.getState().controler()).toBeNull();
    expect(await b.store.getState().valider()).toBeNull();
    expect(envoi).not.toHaveBeenCalled();
    const s = b.store.getState();
    expect(s.dernierResultat?.message).toBe(MESSAGE_LOT_DEPLACE);
    expect(gesteEnAttente(s)).toBe(true);
    expect(s.formulaire.valeurTexte).toBe('70');
  });

  it('base relue dans le même ordre : le nouvel essai s’enregistre sur le même lot', async () => {
    const b = await creerBanc();
    const envoi = await refuserTest(b);
    baseStore.getState().marquerARelire();
    expect(await b.store.getState().valider()).toMatchObject({
      type: 'enregistree',
      identifiant: ID_A_TRIER,
    });
    expect(envoi).toHaveBeenCalledTimes(1);
    expect(b.store.getState().lotGeste).toBeNull();
  });

  it('geste ouvert sans base prête : jamais d’écriture, même la base revenue', async () => {
    const b = await creerBanc();
    baseStore.setState({ etat: { statut: 'chargement' } });
    b.store.getState().ouvrir('test', LIGNE_A_TRIER);
    b.store.getState().modifier({ valeurTexte: '70' });
    expect(b.store.getState().lotGeste).toBeNull();
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat?.message).toBe(RAISON_BASE);
    baseStore.getState().remplacer(b.base);
    const envoi = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat?.message).toBe(MESSAGE_LOT_DEPLACE);
    expect(envoi).not.toHaveBeenCalled();
  });
});

describe('gesteStore : ouvrir, quitter, abandonner (10.1 D-03, D-04)', () => {
  it('lot A en écriture, ouvrir sur le lot B : sans effet ; A réussit, aucun geste ouvert', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    const { finir } = retenirEcriture(b);
    const promesse = b.store.getState().valider();
    b.store.getState().ouvrir('test', 2);
    expect(b.store.getState().geste).toEqual({ type: 'tri', ligne: LIGNE_A_TRIER });
    expect(b.store.getState().formulaire.masseTexte).toBe('150');
    finir();
    await promesse;
    expect(b.store.getState().geste).toBeNull();
    expect(b.store.getState().dernierResultat).toMatchObject({
      type: 'succes',
      ligne: LIGNE_A_TRIER,
    });
  });

  it('ouvrir sans effet : écriture d’un autre écran, ou refus en attente', async () => {
    const b = await creerBanc();
    baseStore.setState({ ecritureEnCours: 'sortie' });
    b.store.getState().ouvrir('test', 2);
    expect(b.store.getState().geste).toBeNull();
    baseStore.setState({ ecritureEnCours: null });

    await refuserTest(b);
    const avant = b.store.getState();
    b.store.getState().ouvrir('tri', 2);
    expect(b.store.getState()).toBe(avant);
  });

  it('quitter ferme une saisie ordinaire ; garde tout pendant une écriture et après un refus', async () => {
    const b = await creerBanc();
    ouvrirTri(b);
    b.store.getState().quitter();
    expect(b.store.getState().geste).toBeNull();
    expect(b.store.getState().lotGeste).toBeNull();

    ouvrirTri(b);
    const { finir } = retenirEcriture(b, 'verrou_occupe');
    const promesse = b.store.getState().valider();
    b.store.getState().quitter();
    expect(b.store.getState().geste).not.toBeNull();
    finir();
    await promesse;
    const avant = b.store.getState();
    b.store.getState().quitter();
    expect(b.store.getState()).toBe(avant);
    expect(gesteEnAttente(avant)).toBe(true);
  });

  it('abandonner : ferme et efface ; sans effet en écriture ou tant que l’issue est incertaine', async () => {
    const b = await creerBanc();
    await refuserTest(b);
    b.store.setState({ enregistrementEnCours: true });
    b.store.getState().abandonner();
    expect(b.store.getState().geste).not.toBeNull();
    b.store.setState({ enregistrementEnCours: false, bloqueJusquaRelecture: true });
    b.store.getState().abandonner();
    expect(gesteEnAttente(b.store.getState())).toBe(true);
    b.store.setState({ bloqueJusquaRelecture: false });
    b.store.getState().abandonner();
    expect(b.store.getState()).toMatchObject({
      geste: null,
      lotGeste: null,
      dernierResultat: null,
    });
  });
});

describe('gesteStore : relireBase rend son résultat (10.1 D-07)', () => {
  it('ok, repli, echec ou perimee ; ne lève rien hors de ok', async () => {
    const b = await creerBanc();
    b.store.setState({ bloqueJusquaRelecture: true, messageIncertain: 'Résultat inconnu.' });
    const reel = await b.depot.charger();
    const charger = vi.spyOn(b.depot, 'charger');
    charger.mockRejectedValueOnce(new Error('réseau'));
    expect(await b.store.getState().relireBase()).toBe('echec');
    charger.mockResolvedValueOnce({ ...reel, seq: reel.seq - 1 });
    expect(await b.store.getState().relireBase()).toBe('perimee');
    charger.mockResolvedValueOnce({ ...reel, repli: true });
    expect(await b.store.getState().relireBase()).toBe('repli');
    expect(b.store.getState().messageIncertain).toBe('Résultat inconnu.');
    expect(await b.store.getState().relireBase()).toBe('ok');
    expect(b.store.getState().bloqueJusquaRelecture).toBe(false);
  });
});
