import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { miniV2Signee } from '../../tests/fixtures/baseV2';
import { creerDepot } from '../base/depot';
import { ErreurDepot, MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from '../base/erreurs';
import type { AnnexeLue, Depot } from '../base/types';
import { isoDepuisSerie, serieDuJourLocal } from '../domaine/dates/serie';
import type { LotCalcule } from '../domaine/stock/vueLots';
import { creerClaudeFactice } from '../plateforme/factice/creerClaudeFactice';
import type { EtatCapacite, NomCapacite, Plateforme } from '../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import { creerSortiesStore, MESSAGE_BASE_A_RELIRE, MESSAGE_DEJA_EN_COURS } from './sortiesStore';

const MAINTENANT = new Date(2026, 11, 7, 9, 0);

let mini: Uint8Array;
beforeAll(async () => {
  mini = await miniV2Signee();
});
afterEach(() => {
  baseStore.setState({ ecritureEnCours: null });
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
  const store = creerSortiesStore();
  store.getState().demarrer({ plateforme: plateformeDe(sans), horloge: () => MAINTENANT });
  const seq = () => {
    const e = baseStore.getState().etat;
    return e.statut === 'pret' ? e.base.seq : -1;
  };
  const vue = () => {
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret' || !e.vue) throw new Error('vue attendue');
    return e.vue;
  };
  const lotDe = (famille: LotCalcule['famille'], minG = 50): LotCalcule => {
    const l = vue().lots.find(
      (x) =>
        x.famille === famille &&
        !x.identifiantEnDouble &&
        (famille !== 'disponible' || (x.restantG ?? 0) >= minG),
    );
    if (l === undefined) throw new Error('lot de test introuvable : ' + famille);
    return l;
  };
  return { store, depot, base, seq, vue, lotDe };
}

type Banc = Awaited<ReturnType<typeof creerBanc>>;

function remplir(
  b: Banc,
  masse = '12,5',
  lot: string = b.lotDe('disponible').lot.identifiant,
): void {
  b.store.getState().modifier({
    lot,
    masseTexte: masse,
    destination: b.base.classeurV2!.listes.destinations[0]!,
  });
}

beforeEach(() => {
  // 07.1 D-05 : une base plus ancienne n'est plus remplacée, l'état d'un test précédent est écarté.
  baseStore.setState({ etat: { statut: 'chargement' }, ecritureEnCours: null });
});

describe('sortiesStore : état et permission', () => {
  it('état initial : sortie chantier, date du jour, champs vides', async () => {
    const b = await creerBanc();
    const s = b.store.getState();
    expect(s.formulaire).toEqual({
      lot: '',
      type: 'sortie chantier',
      dateIso: isoDepuisSerie(serieDuJourLocal(MAINTENANT)),
      masseTexte: '',
      destination: '',
      destinationHorsListeConfirmee: false,
      sens: 'en moins',
      motif: '',
      brut: false,
      remarque: '',
      doublonConfirme: false,
    });
    expect(s.enregistrementEnCours).toBeNull();
    expect(s.bloqueJusquaRelecture).toBe(false);
    expect(s.dernierResultat).toBeNull();
  });

  it('permission : permise avec db et assets, refusée sinon ou sans base prête', async () => {
    const b = await creerBanc();
    expect(b.store.getState().permission()).toEqual({ permis: true, raison: null });
    const sansAssets = await creerBanc(['assets']);
    const p = sansAssets.store.getState().permission();
    expect(p.permis).toBe(false);
    expect(p.raison).not.toBeNull();
    baseStore.setState({ etat: { statut: 'chargement' } });
    expect(b.store.getState().permission()).toEqual({
      permis: false,
      raison: "Votre base n'est pas encore ouverte.",
    });
  });

  it('permission refusée si la base est en repli (lecture seule)', async () => {
    const b = await creerBanc();
    const etat = baseStore.getState().etat;
    if (etat.statut !== 'pret') throw new Error('base attendue prête');
    baseStore.setState({ etat: { ...etat, base: { ...etat.base, repli: true } } });
    expect(b.store.getState().permission()).toEqual({
      permis: false,
      raison: MESSAGE_BASE_EN_REPLI,
    });
  });

  it('permission refusée par défaut avant demarrer', () => {
    const store = creerSortiesStore();
    expect(store.getState().permission().permis).toBe(false);
  });

  it('preremplirLot pose l’identifiant exact ; avec un type, pose l’ajustement', async () => {
    const b = await creerBanc();
    const lot = b.lotDe('disponible');
    b.store.setState({ dernierResultat: { type: 'refus', message: 'x' } });
    b.store.getState().preremplirLot(lot.ligne);
    expect(b.store.getState().formulaire.lot).toBe(lot.lot.identifiant);
    expect(b.store.getState().formulaire.type).toBe('sortie chantier');
    expect(b.store.getState().dernierResultat).toBeNull();
    b.store.getState().modifier({ sens: 'en plus' });
    b.store.getState().preremplirLot(lot.ligne, "ajustement d'inventaire");
    expect(b.store.getState().formulaire).toMatchObject({
      lot: lot.lot.identifiant,
      type: "ajustement d'inventaire",
      sens: 'en moins',
    });
  });

  it('preremplirLot avec brut coche la case sur un lot À trier seulement', async () => {
    const b = await creerBanc();
    const aTrier = b.lotDe('a_trier');
    b.store.getState().preremplirLot(aTrier.ligne, undefined, true);
    expect(b.store.getState().formulaire.brut).toBe(true);
    b.store.getState().preremplirLot(aTrier.ligne);
    expect(b.store.getState().formulaire.brut).toBe(false);
    b.store.getState().preremplirLot(b.lotDe('disponible').ligne, undefined, true);
    expect(b.store.getState().formulaire.brut).toBe(false);
  });

  it('modifier la destination remet la confirmation hors liste à false', async () => {
    const b = await creerBanc();
    b.store.getState().modifier({ destination: 'Ailleurs' });
    b.store.getState().modifier({ destinationHorsListeConfirmee: true });
    expect(b.store.getState().formulaire.destinationHorsListeConfirmee).toBe(true);
    b.store.getState().modifier({ destination: 'Autre' });
    expect(b.store.getState().formulaire.destinationHorsListeConfirmee).toBe(false);
  });

  it('doublonConfirme : remis à false par un changement de masse, pas par la remarque', async () => {
    const b = await creerBanc();
    b.store.getState().modifier({ doublonConfirme: true });
    b.store.getState().modifier({ remarque: 'x' });
    expect(b.store.getState().formulaire.doublonConfirme).toBe(true);
    b.store.getState().modifier({ masseTexte: '5' });
    expect(b.store.getState().formulaire.doublonConfirme).toBe(false);
    b.store.getState().modifier({ masseTexte: '6', doublonConfirme: true });
    expect(b.store.getState().formulaire.doublonConfirme).toBe(true);
    b.store.getState().reinitialiser();
    expect(b.store.getState().formulaire.doublonConfirme).toBe(false);
  });

  it('brut : remis à false quand le lot choisi n’est plus À trier', async () => {
    const b = await creerBanc();
    b.store.getState().modifier({ lot: b.lotDe('a_trier').lot.identifiant, brut: true });
    expect(b.store.getState().formulaire.brut).toBe(true);
    b.store.getState().modifier({ lot: b.lotDe('disponible').lot.identifiant });
    expect(b.store.getState().formulaire.brut).toBe(false);
  });

  it('controler : null sans base prête, résultat du contrôle sinon', async () => {
    const b = await creerBanc();
    remplir(b, '999999');
    const r = b.store.getState().controler();
    expect(r?.pret).toBe(false);
    expect(r?.problemes.some((p) => p.code === 'stock_insuffisant')).toBe(true);
    baseStore.setState({ etat: { statut: 'chargement' } });
    expect(b.store.getState().controler()).toBeNull();
  });

  it('controler : lot À trier sans la case brut, refus parlant', async () => {
    const b = await creerBanc();
    remplir(b, '10', b.lotDe('a_trier').lot.identifiant);
    const r = b.store.getState().controler();
    expect(r?.brutPossible).toBe(true);
    expect(r?.problemes.map((p) => p.message)).toContain(
      "Ce lot n'est pas encore trié : enregistrez le tri, ou cochez Sortie de brut",
    );
  });
});

describe('sortiesStore : valider', () => {
  it('enregistre, rafraîchit la base et réinitialise lot et masse', async () => {
    const b = await creerBanc();
    const id = b.lotDe('disponible').lot.identifiant;
    remplir(b);
    const avant = b.seq();
    const issue = await b.store.getState().valider();
    expect(issue?.type).toBe('enregistree');
    expect(b.seq()).toBeGreaterThan(avant);
    const s = b.store.getState();
    expect(s.dernierResultat).toMatchObject({
      type: 'succes',
      message: `Mouvement enregistré (Sortie chantier) : − 12,5 g pour le lot ${id}.`,
      identifiant: id,
    });
    expect(s.formulaire.lot).toBe('');
    expect(s.formulaire.masseTexte).toBe('');
    expect(s.formulaire.destination).toBe(b.base.classeurV2!.listes.destinations[0]);
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    expect(s.enregistrementEnCours).toBeNull();
  });

  it('ajustement en plus : masse signée positive dans le message', async () => {
    const b = await creerBanc();
    const id = b.lotDe('disponible').lot.identifiant;
    b.store.getState().modifier({
      lot: id,
      type: "ajustement d'inventaire",
      sens: 'en plus',
      motif: 'Recomptage',
      masseTexte: '92',
    });
    const issue = await b.store.getState().valider();
    expect(issue?.type).toBe('enregistree');
    expect(b.store.getState().dernierResultat).toMatchObject({
      type: 'succes',
      message: `Mouvement enregistré (Ajustement d'inventaire) : + 92 g pour le lot ${id}.`,
    });
  });

  it('verrou tenu par la réception : refus, aucune écriture', async () => {
    const b = await creerBanc();
    remplir(b);
    baseStore.setState({ ecritureEnCours: 'reception' });
    const avant = b.seq();
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toEqual({
      type: 'refus',
      message: MESSAGE_ECRITURE_EN_COURS,
    });
    expect(b.seq()).toBe(avant);
    expect(baseStore.getState().ecritureEnCours).toBe('reception');
  });

  it('double appel simultané : le second est refusé', async () => {
    const b = await creerBanc();
    remplir(b);
    const premier = b.store.getState().valider();
    const second = await b.store.getState().valider();
    expect(second).toBeNull();
    expect(b.store.getState().dernierResultat).toEqual({
      type: 'refus',
      message: MESSAGE_DEJA_EN_COURS,
    });
    expect((await premier)?.type).toBe('enregistree');
  });

  it('sans capacité d’enregistrement : refus avec la raison, jamais permissif', async () => {
    const b = await creerBanc(['db']);
    remplir(b);
    const avant = b.seq();
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat?.type).toBe('refus');
    expect(b.seq()).toBe(avant);
  });

  it('refus de contrôle : message rendu, verrou libéré', async () => {
    const b = await creerBanc();
    remplir(b, '999999');
    const issue = await b.store.getState().valider();
    expect(issue).toMatchObject({ type: 'refusee', code: 'controle' });
    expect(b.store.getState().dernierResultat?.type).toBe('refus');
    expect(baseStore.getState().ecritureEnCours).toBeNull();
  });

  it('échec d’écriture : le verrou commun et l’état en cours sont libérés', async () => {
    const b = await creerBanc();
    remplir(b);
    vi.spyOn(b.depot, 'enregistrer').mockRejectedValueOnce(new Error('boum'));
    const issue = await b.store.getState().valider();
    expect(issue?.type).not.toBe('enregistree');
    expect(b.store.getState().dernierResultat?.type).toBe('refus');
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    expect(b.store.getState().enregistrementEnCours).toBeNull();
  });
});

describe('sortiesStore : mouvement en double (07.1 D-03)', () => {
  it('second mouvement identique : refusé tant que non confirmé, enregistré après confirmation', async () => {
    const b = await creerBanc();
    remplir(b);
    expect((await b.store.getState().valider())?.type).toBe('enregistree');
    remplir(b);
    expect(b.store.getState().controler()?.doublon).toBe(true);
    const refus = await b.store.getState().valider();
    expect(refus).toMatchObject({ type: 'refusee', code: 'controle' });
    b.store.getState().modifier({ doublonConfirme: true });
    expect((await b.store.getState().valider())?.type).toBe('enregistree');
  });

  it('après une issue incertaine puis une relecture contenant la sortie : le doublon est signalé', async () => {
    const b = await creerBanc();
    remplir(b);
    expect((await b.store.getState().valider())?.type).toBe('enregistree');
    b.store.setState({ bloqueJusquaRelecture: true, messageIncertain: 'Résultat inconnu.' });
    await b.store.getState().relireBase();
    remplir(b);
    expect(b.store.getState().controler()?.doublon).toBe(true);
  });
});

describe('sortiesStore : annuler et incertitude', () => {
  it('annuler : mouvement opposé, message de remise au lot', async () => {
    const b = await creerBanc();
    const id = b.lotDe('disponible').lot.identifiant;
    remplir(b, '12,5');
    const ecrit = await b.store.getState().valider();
    if (ecrit?.type !== 'enregistree') throw new Error('écriture attendue');
    const issue = await b.store.getState().annuler(ecrit.ligne);
    expect(issue).toMatchObject({ type: 'enregistree', annulation: true });
    expect(b.store.getState().dernierResultat).toMatchObject({
      type: 'succes',
      message: `Mouvement annulé : 12,5 g remis au lot ${id}.`,
    });
    expect(baseStore.getState().ecritureEnCours).toBeNull();
  });

  it('issue incertaine : blocage jusqu’à la relecture de la base', async () => {
    const b = await creerBanc();
    remplir(b);
    b.store.setState({ bloqueJusquaRelecture: true, messageIncertain: 'Résultat inconnu.' });
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toEqual({
      type: 'refus',
      message: MESSAGE_BASE_A_RELIRE,
    });
    expect(await b.store.getState().annuler(2)).toBeNull();
    await b.store.getState().relireBase();
    expect(b.store.getState().bloqueJusquaRelecture).toBe(false);
    expect(b.store.getState().messageIncertain).toBeNull();
  });

  it('relireBase en échec : reste bloqué, message gardé', async () => {
    const b = await creerBanc();
    b.store.setState({ bloqueJusquaRelecture: true, messageIncertain: 'Résultat inconnu.' });
    vi.spyOn(b.depot, 'charger').mockRejectedValueOnce(new Error('réseau'));
    await b.store.getState().relireBase();
    expect(b.store.getState().bloqueJusquaRelecture).toBe(true);
    expect(b.store.getState().messageIncertain).toBe('Résultat inconnu.');
  });
});

describe('sortiesStore : base à jour avant d’écrire et relecture ratée (04.1-05)', () => {
  const etatPret = () => {
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base non prête');
    return e;
  };

  it('base du store en repli : refus sans écriture', async () => {
    const b = await creerBanc();
    const e = etatPret();
    baseStore.setState({ etat: { ...e, base: { ...e.base, repli: true } } });
    remplir(b);
    const spy = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toEqual({
      type: 'refus',
      message: MESSAGE_BASE_EN_REPLI,
    });
    expect(spy).not.toHaveBeenCalled();
  });

  it('enregistrée mais relecture ratée : base à relire, base du store inchangée', async () => {
    const b = await creerBanc();
    remplir(b);
    vi.spyOn(b.depot, 'charger').mockRejectedValueOnce(new Error('réseau'));
    const avant = etatPret().base;
    const issue = await b.store.getState().valider();
    expect(issue).toMatchObject({ type: 'enregistree', base: null });
    expect(baseStore.getState().baseARelire).toBe(true);
    expect(etatPret().base).toBe(avant);
    const r = b.store.getState().dernierResultat;
    expect(r?.type).toBe('succes');
    expect(r?.message.endsWith('La base affichée sera relue avant la prochaine saisie.')).toBe(
      true,
    );
  });

  it('issue incertaine : base à relire et saisie bloquée (D-05, 04.2)', async () => {
    const b = await creerBanc();
    remplir(b);
    vi.spyOn(b.depot, 'enregistrer').mockRejectedValueOnce(new ErreurDepot('issue_inconnue'));
    vi.spyOn(b.depot, 'charger').mockRejectedValueOnce(new Error('réseau'));
    const issue = await b.store.getState().valider();
    expect(issue).toMatchObject({ type: 'incertaine' });
    expect(baseStore.getState().baseARelire).toBe(true);
    expect(b.store.getState().bloqueJusquaRelecture).toBe(true);
  });

  it('base à relire et relecture en échec : refus injoignable, verrou libéré, aucune écriture', async () => {
    const b = await creerBanc();
    baseStore.getState().marquerARelire();
    remplir(b);
    vi.spyOn(b.depot, 'charger').mockRejectedValueOnce(new Error('réseau'));
    const spy = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toEqual({
      type: 'refus',
      message: MESSAGES_DEPOT.injoignable,
    });
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    expect(b.store.getState().enregistrementEnCours).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it('base à relire et relecture en repli : refus base en repli', async () => {
    const b = await creerBanc();
    baseStore.getState().marquerARelire();
    remplir(b);
    const reel = await b.depot.charger();
    vi.spyOn(b.depot, 'charger').mockResolvedValueOnce({ ...reel, repli: true });
    const spy = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toEqual({
      type: 'refus',
      message: MESSAGE_BASE_EN_REPLI,
    });
    expect(spy).not.toHaveBeenCalled();
  });

  it('relireBase : en repli, reste bloqué', async () => {
    const b = await creerBanc();
    b.store.setState({ bloqueJusquaRelecture: true, messageIncertain: 'Résultat inconnu.' });
    const reel = await b.depot.charger();
    vi.spyOn(b.depot, 'charger').mockResolvedValueOnce({ ...reel, repli: true });
    await b.store.getState().relireBase();
    expect(b.store.getState().bloqueJusquaRelecture).toBe(true);
  });
});

describe('sortiesStore : relecture réussie hors de son bouton (04.5 C7)', () => {
  const incertain = (b: Banc) =>
    b.store.setState({
      bloqueJusquaRelecture: true,
      messageIncertain: 'Résultat inconnu.',
      dernierResultat: { type: 'refus', message: 'Résultat inconnu.' },
    });

  it('relecture par le chemin du bandeau : déblocage, puis le mouvement est de nouveau accepté', async () => {
    const b = await creerBanc();
    incertain(b);
    expect(await baseStore.getState().relire()).toBe('ok');
    const s = b.store.getState();
    expect(s.bloqueJusquaRelecture).toBe(false);
    expect(s.messageIncertain).toBeNull();
    expect(s.dernierResultat).toBeNull();
    remplir(b);
    const issue = await b.store.getState().valider();
    expect(issue?.type).toBe('enregistree');
  });

  it('relecture en échec : blocage et message conservés', async () => {
    const b = await creerBanc();
    incertain(b);
    vi.spyOn(b.depot, 'charger').mockRejectedValueOnce(new Error('réseau'));
    expect(await baseStore.getState().relire()).toBe('echec');
    expect(b.store.getState().bloqueJusquaRelecture).toBe(true);
    expect(b.store.getState().messageIncertain).toBe('Résultat inconnu.');
  });

  it('relecture en repli : blocage conservé', async () => {
    const b = await creerBanc();
    incertain(b);
    const reel = await b.depot.charger();
    vi.spyOn(b.depot, 'charger').mockResolvedValueOnce({ ...reel, repli: true });
    expect(await baseStore.getState().relire()).toBe('repli');
    expect(b.store.getState().bloqueJusquaRelecture).toBe(true);
    expect(b.store.getState().messageIncertain).toBe('Résultat inconnu.');
  });

  it('un second demarrer remplace l’abonnement sans le doubler', async () => {
    const b = await creerBanc();
    const espion = vi.spyOn(baseStore, 'subscribe');
    const desabonnements: ReturnType<typeof vi.fn>[] = [];
    espion.mockImplementation(() => {
      const d = vi.fn();
      desabonnements.push(d);
      return d;
    });
    const deps = { plateforme: plateformeDe(), horloge: () => MAINTENANT };
    b.store.getState().demarrer(deps);
    b.store.getState().demarrer(deps);
    espion.mockRestore();
    expect(desabonnements).toHaveLength(2);
    expect(desabonnements[0]).toHaveBeenCalledTimes(1);
    expect(desabonnements[1]).not.toHaveBeenCalled();
  });
});

describe('sortiesStore : préparation en échec et relecture périmée (07.1 D-05, D-06)', () => {
  it('base illisible : refus affiché, verrou libéré, jamais de rejet', async () => {
    const b = await creerBanc();
    remplir(b);
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base prête attendue');
    baseStore.setState({
      etat: { ...e, base: { ...e.base, octets: new Uint8Array([1, 2, 3]) } },
    });
    expect(await b.store.getState().valider()).toBeNull();
    const s = b.store.getState();
    expect(s.dernierResultat?.type).toBe('refus');
    const message = s.dernierResultat?.type === 'refus' ? s.dernierResultat.message : '';
    expect(message.startsWith("La sortie n'a pas pu être préparée : ")).toBe(true);
    expect(message.endsWith('Réessayez.')).toBe(true);
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    expect(s.enregistrementEnCours).toBeNull();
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

describe('sortiesStore : relireBase rend son résultat (10.1 D-07)', () => {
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
