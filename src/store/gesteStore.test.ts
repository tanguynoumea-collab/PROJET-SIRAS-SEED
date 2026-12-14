import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { miniV2Signee } from '../../tests/fixtures/baseV2';
import { creerDepot } from '../base/depot';
import { ErreurDepot, MESSAGE_BASE_EN_REPLI } from '../base/erreurs';
import type { AnnexeLue, Depot } from '../base/types';
import { isoDepuisSerie, serieDuJourLocal } from '../domaine/dates/serie';
import { creerClaudeFactice } from '../plateforme/factice/creerClaudeFactice';
import type { EtatCapacite, NomCapacite, Plateforme } from '../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import { creerGesteStore, MESSAGE_CONFIRMER_ANNULATION } from './gesteStore';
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
