import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerBancEspece } from '../../tests/fabriques/bancEspece';
import type { EtatCapacite, NomCapacite, Plateforme } from '../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import { creerEspeceStore, MESSAGE_AUCUN_CHANGEMENT } from './especeStore';

const ALPHA = 'Genre-test alpha';

beforeEach(() => {
  // Une base plus ancienne n'est jamais remise en mémoire : l'état du test précédent est écarté.
  baseStore.setState({ etat: { statut: 'chargement' }, ecritureEnCours: null, baseARelire: false });
});
afterEach(() => {
  baseStore.setState({ ecritureEnCours: null });
  vi.restoreAllMocks();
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
  const b = await creerBancEspece();
  baseStore.setState({ depot: b.depot });
  baseStore.getState().remplacer(b.base);
  const store = creerEspeceStore();
  store.getState().demarrer({ plateforme: plateformeDe(sans) });
  const especeAffichee = () => {
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base prête attendue');
    return e.base.classeurV2.attributsEspeces.find((a) => a.espece === ALPHA)!;
  };
  return { ...b, store, ligne: especeAffichee().ligne, especeAffichee };
}

describe('especeStore : permission', () => {
  it('refusée avant demarrer, avec sa raison', () => {
    const s = creerEspeceStore().getState();
    expect(s.edition).toBeNull();
    expect(s.saisie).toBeNull();
    expect(s.permission()).toEqual({
      permis: false,
      raison: "Votre base n'est pas encore ouverte.",
    });
  });

  it('permise avec db, assets et base prête ; refusée avec raison sinon', async () => {
    const b = await creerBanc();
    expect(b.store.getState().permission()).toEqual({ permis: true, raison: null });
    for (const sans of ['assets', 'db'] as const) {
      const autre = creerEspeceStore();
      autre.getState().demarrer({ plateforme: plateformeDe([sans]) });
      expect(autre.getState().permission().permis).toBe(false);
      expect(autre.getState().permission().raison).toBeTruthy();
    }
    const etat = baseStore.getState().etat;
    if (etat.statut !== 'pret') throw new Error('base prête attendue');
    baseStore.setState({ etat: { ...etat, base: { ...etat.base, repli: true } } });
    expect(b.store.getState().permission().permis).toBe(false);
    expect(b.store.getState().permission().raison).toBeTruthy();
    baseStore.setState({ etat: { statut: 'chargement' } });
    expect(b.store.getState().permission().permis).toBe(false);
    expect(b.store.getState().permission().raison).toBeTruthy();
  });
});

describe('especeStore : ouverture et saisie', () => {
  it('ouvrir prend l’espèce affichée et la saisie initiale, efface le dernier résultat', async () => {
    const b = await creerBanc();
    b.store.setState({ dernierResultat: { type: 'succes', message: 'x', ligne: 1 } });
    b.store.getState().ouvrir(b.ligne);
    const s = b.store.getState();
    expect(s.edition).toEqual({ ligne: b.ligne, origine: b.especeAffichee() });
    expect(s.saisie?.seuilMinimal).toEqual({ texte: '5000', vider: false });
    expect(s.tentative).toBe(false);
    expect(s.dernierResultat).toBeNull();
  });

  it('ouvrir sans effet : permission refusée', async () => {
    const b = await creerBanc(['assets']);
    b.store.getState().ouvrir(b.ligne);
    expect(b.store.getState().edition).toBeNull();
    expect(b.store.getState().saisie).toBeNull();
  });

  it('ouvrir sans effet : ligne inconnue ou enregistrement en cours', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir(b.ligne);
    b.store.getState().changer('famille', 'Gardée');
    const { edition, saisie } = b.store.getState();
    b.store.getState().ouvrir(9999);
    b.store.setState({ enregistrementEnCours: true });
    b.store.getState().ouvrir(b.ligne + 1);
    expect(b.store.getState().edition).toBe(edition);
    expect(b.store.getState().saisie).toBe(saisie);
  });

  it('changer, vider, retablir : un champ vidé puis rétabli revient à sa valeur d’origine', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir(b.ligne);
    b.store.getState().changer('famille', 'Autre famille');
    expect(b.store.getState().controler()?.changements).toHaveLength(1);
    b.store.getState().vider('famille');
    expect(b.store.getState().saisie?.famille.vider).toBe(true);
    expect(b.store.getState().controler()?.modification?.champs.famille?.apres).toBeNull();
    b.store.getState().retablir('famille');
    expect(b.store.getState().saisie?.famille).toEqual({ texte: 'Famille fictive', vider: false });
    expect(b.store.getState().controler()?.changements).toEqual([]);
  });

  it('fermer efface l’édition, sauf pendant un enregistrement', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir(b.ligne);
    b.store.setState({ enregistrementEnCours: true });
    b.store.getState().fermer();
    expect(b.store.getState().edition).not.toBeNull();
    b.store.setState({ enregistrementEnCours: false });
    b.store.getState().fermer();
    expect(b.store.getState().edition).toBeNull();
    expect(b.store.getState().saisie).toBeNull();
    expect(b.store.getState().controler()).toBeNull();
  });
});

describe('especeStore : valider', () => {
  it('sans changement : message, aucun verrou, aucun envoi', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir(b.ligne);
    b.store.getState().changer('famille', '  Famille fictive  ');
    const envoi = vi.spyOn(b.depot, 'enregistrer');
    const verrou = vi.spyOn(baseStore.getState(), 'prendreEcriture');
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat).toEqual({
      type: 'info',
      message: MESSAGE_AUCUN_CHANGEMENT,
      ligne: b.ligne,
    });
    expect(MESSAGE_AUCUN_CHANGEMENT).toBe('Aucun changement à enregistrer');
    expect(verrou).not.toHaveBeenCalled();
    expect(envoi).not.toHaveBeenCalled();
    expect(b.store.getState().edition).not.toBeNull();
  });

  it('erreur de champ : aucun envoi, tentative posée', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir(b.ligne);
    b.store.getState().changer('famille', 'Autre famille');
    b.store.getState().changer('seuilMinimal', 'beaucoup');
    const envoi = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(envoi).not.toHaveBeenCalled();
    expect(b.store.getState().tentative).toBe(true);
    expect(b.store.getState().dernierResultat).toBeNull();
    expect(b.store.getState().controler()?.erreurs.seuilMinimal).toBeTruthy();
  });

  it('trois champs : une seule écriture, panneau fermé, succès, base affichée relue', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir(b.ligne);
    b.store.getState().changer('famille', 'Autre famille');
    b.store.getState().changer('dureeConservation', '36');
    b.store.getState().changer('seuilMinimal', '12,5');
    const promesse = b.store.getState().valider();
    expect(b.store.getState().enregistrementEnCours).toBe(true);
    expect(baseStore.getState().ecritureEnCours).toBe('espece');
    // Aucun affichage optimiste.
    expect(b.especeAffichee().famille).toEqual({ etat: 'renseigne', valeur: 'Famille fictive' });
    expect((await promesse)?.type).toBe('enregistree');
    const s = b.store.getState();
    expect(s.edition).toBeNull();
    expect(s.saisie).toBeNull();
    expect(s.enregistrementEnCours).toBe(false);
    expect(s.dernierResultat).toEqual({
      type: 'succes',
      message: 'Attributs enregistrés',
      ligne: b.ligne,
    });
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    const relue = await b.depot.charger();
    expect(relue.seq).toBe(b.base.seq + 1);
    expect(b.especeAffichee()).toEqual(
      relue.classeurV2.attributsEspeces.find((a) => a.espece === ALPHA),
    );
    expect(b.especeAffichee().seuilMinimal).toEqual({ etat: 'renseigne', valeur: 12.5 });
  });

  it('verrou tenu par un geste : refus local, saisie gardée', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir(b.ligne);
    b.store.getState().changer('famille', 'Autre famille');
    baseStore.setState({ ecritureEnCours: 'geste' });
    const envoi = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(envoi).not.toHaveBeenCalled();
    expect(b.store.getState().dernierResultat).toMatchObject({
      type: 'refus',
      message: MESSAGE_ECRITURE_EN_COURS,
    });
    expect(b.store.getState().saisie?.famille.texte).toBe('Autre famille');
    expect(baseStore.getState().ecritureEnCours).toBe('geste');
  });

  it('préparation en échec : refus affiché, verrou libéré', async () => {
    const b = await creerBanc();
    b.store.getState().ouvrir(b.ligne);
    b.store.getState().changer('famille', 'Autre famille');
    const etat = baseStore.getState().etat;
    if (etat.statut !== 'pret') throw new Error('base prête attendue');
    baseStore.setState({
      etat: { ...etat, base: { ...etat.base, octets: new Uint8Array([1, 2, 3]) } },
    });
    expect(await b.store.getState().valider()).toBeNull();
    const message = b.store.getState().dernierResultat?.message ?? '';
    expect(message.startsWith("La modification n'a pas pu être préparée : ")).toBe(true);
    expect(message.endsWith('Réessayez.')).toBe(true);
    expect(baseStore.getState().ecritureEnCours).toBeNull();
  });
});
