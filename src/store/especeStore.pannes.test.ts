import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerBancEspece } from '../../tests/fabriques/bancEspece';
import { avecEspeces } from '../../tests/fixtures/attributsV2';
import { MESSAGE_INTERROMPU_ESPECE } from '../base/enregistrerEspece';
import type { CleAttribut } from '../domaine/especes/attributs';
import type { ValeurCellule } from '../domaine/modele/types';
import { MESSAGE_VALEUR_CHANGEE, modifierEspece } from '../domaine/xlsx/modifierEspece';
import type { EtatCapacite, NomCapacite, Plateforme } from '../plateforme/types';
import { baseStore } from './baseStore';
import { creerEspeceStore } from './especeStore';
import { MESSAGE_BASE_A_RELIRE } from './messages';

const ALPHA = 'Genre-test alpha';

beforeEach(() => {
  baseStore.setState({ etat: { statut: 'chargement' }, ecritureEnCours: null, baseARelire: false });
});
afterEach(() => {
  baseStore.setState({ ecritureEnCours: null });
  vi.restoreAllMocks();
});

const noms: NomCapacite[] = ['sample', 'assets', 'db', 'downloads'];
const plateforme: Plateforme = {
  mode: 'factice',
  capacites: Object.fromEntries(
    noms.map((nom): [NomCapacite, EtatCapacite] => [nom, { nom, statut: 'disponible' }]),
  ) as Plateforme['capacites'],
  sample: null,
  assets: null,
  db: null,
  downloads: null,
  lireAssetTexte: null,
  lireAssetBlob: null,
  limitesSample: null,
};

const nombre = (valeur: number): ValeurCellule => ({ type: 'nombre', valeur });

async function creerBanc() {
  const b = await creerBancEspece();
  baseStore.setState({ depot: b.depot });
  baseStore.getState().remplacer(b.base);
  const store = creerEspeceStore();
  store.getState().demarrer({ plateforme });
  const especeAffichee = () => {
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base prête attendue');
    return e.base.classeurV2.attributsEspeces.find((a) => a.espece === ALPHA)!;
  };
  const ligne = especeAffichee().ligne;
  store.getState().ouvrir(ligne);

  /** Un second onglet écrit ces octets après l'ouverture de la fiche. */
  async function autreOnglet(octets: (depuis: Uint8Array) => Promise<Uint8Array>) {
    b.etat.temps += 10_000;
    const autre = await b.depotAutreOnglet();
    const lue = await autre.charger();
    await autre.enregistrer(await octets(lue.octets), {
      seqCharge: lue.seq,
      origine: 'ecriture',
    });
    b.etat.temps += 10_000;
  }
  const changeAilleurs = (cle: CleAttribut, valeur: number) =>
    autreOnglet(async (octets) => {
      const a = especeAffichee();
      const m = {
        ligne: a.ligne,
        code: a.code,
        espece: a.espece,
        champs: { [cle]: { avant: a[cle], apres: nombre(valeur) } },
      };
      return (await modifierEspece(octets, m)).bytes;
    });

  const attributsEnregistres = async () =>
    (await b.depot.charger()).classeurV2.attributsEspeces.find((a) => a.espece === ALPHA)!;

  return { ...b, store, ligne, especeAffichee, autreOnglet, changeAilleurs, attributsEnregistres };
}

const renseigne = (valeur: string | number) => ({ etat: 'renseigne', valeur });

describe('especeStore : valeur changée ailleurs (D-10)', () => {
  it('seuil changé puis base relue : refus, « Avant » relu, saisie gardée, second essai réussi', async () => {
    const b = await creerBanc();
    b.store.getState().changer('seuilMinimal', '100');
    await b.changeAilleurs('seuilMinimal', 42);
    expect(await baseStore.getState().relire()).toBe('ok');
    // Une simple relecture n'absorbe pas l'écart.
    expect(b.store.getState().edition?.origine.seuilMinimal).toEqual(renseigne(5000));

    expect((await b.store.getState().valider())?.type).toBe('refusee');
    const s = b.store.getState();
    expect(s.dernierResultat).toEqual({
      type: 'refus',
      message: MESSAGE_VALEUR_CHANGEE,
      ligne: b.ligne,
    });
    expect(s.edition?.origine.seuilMinimal).toEqual(renseigne(42));
    expect(s.saisie?.seuilMinimal.texte).toBe('100');
    expect(s.controler()?.changements).toMatchObject([{ cle: 'seuilMinimal', avant: '42 g' }]);

    expect((await s.valider())?.type).toBe('enregistree');
    expect((await b.attributsEnregistres()).seuilMinimal).toEqual(renseigne(100));
  });

  it('conflit vu pendant l’enregistrement : la base relue devient l’origine', async () => {
    const b = await creerBanc();
    b.store.getState().changer('seuilMinimal', '100');
    await b.changeAilleurs('seuilMinimal', 42);
    expect((await b.store.getState().valider())?.type).toBe('refusee');
    expect(b.store.getState().dernierResultat?.message).toBe(MESSAGE_VALEUR_CHANGEE);
    expect(b.store.getState().edition?.origine.seuilMinimal).toEqual(renseigne(42));
    expect(b.store.getState().saisie?.seuilMinimal.texte).toBe('100');
  });

  it('champ non touché changé ailleurs, base relue : jamais remis à son ancienne valeur', async () => {
    const b = await creerBanc();
    b.store.getState().changer('dureeConservation', '36');
    await b.changeAilleurs('seuilMinimal', 42);
    expect(await baseStore.getState().relire()).toBe('ok');
    expect((await b.store.getState().valider())?.type).toBe('enregistree');
    const lu = await b.attributsEnregistres();
    expect(lu.seuilMinimal).toEqual(renseigne(42));
    expect(lu.dureeConservation).toEqual(renseigne(36));
  });

  it('champ non touché changé ailleurs, sans relecture : la saisie intacte suit la base', async () => {
    const b = await creerBanc();
    b.store.getState().changer('dureeConservation', '36');
    await b.changeAilleurs('seuilMinimal', 42);
    expect((await b.store.getState().valider())?.type).toBe('refusee');
    expect(b.store.getState().saisie?.seuilMinimal.texte).toBe('42');
    expect((await b.store.getState().valider())?.type).toBe('enregistree');
    const lu = await b.attributsEnregistres();
    expect(lu.seuilMinimal).toEqual(renseigne(42));
    expect(lu.dureeConservation).toEqual(renseigne(36));
  });

  it('espèce renommée ou déplacée : refus, rien d’écrit, saisie gardée', async () => {
    const b = await creerBanc();
    b.store.getState().changer('dureeConservation', '36');
    await b.autreOnglet((o) => avecEspeces(o, [{ code: 'ZZZ', espece: 'Nova fictiva' }]));
    expect(await baseStore.getState().relire()).toBe('ok');
    const { seq } = await b.depot.charger();
    const origine = b.store.getState().edition?.origine;
    expect((await b.store.getState().valider())?.type).toBe('refusee');
    expect((await b.depot.charger()).seq).toBe(seq);
    expect(b.store.getState().edition?.origine).toBe(origine);
    expect(b.store.getState().saisie?.dureeConservation.texte).toBe('36');
  });
});

describe('especeStore : issue incertaine et accusé perdu (D-25)', () => {
  async function rendreIncertain(ecrite: boolean) {
    const b = await creerBanc();
    b.store.getState().changer('dureeConservation', '36');
    b.etat.regle = b.panneUneFois(ecrite);
    vi.spyOn(b.depot, 'charger').mockRejectedValueOnce(new Error('réseau'));
    const issue = await b.store.getState().valider();
    b.etat.regle = null;
    expect(issue?.type).toBe('incertaine');
    return b;
  }

  it('blocage et message ; valider refusé localement ; une relecture réussie le lève', async () => {
    const b = await rendreIncertain(false);
    expect(b.store.getState().bloqueJusquaRelecture).toBe(true);
    expect(b.store.getState().messageIncertain).toBe(MESSAGE_INTERROMPU_ESPECE);
    expect(b.store.getState().dernierResultat?.message).toBe(MESSAGE_INTERROMPU_ESPECE);
    expect(baseStore.getState().baseARelire).toBe(true);

    const envoi = vi.spyOn(b.depot, 'enregistrer');
    expect(await b.store.getState().valider()).toBeNull();
    expect(b.store.getState().dernierResultat?.message).toBe(MESSAGE_BASE_A_RELIRE);
    expect(envoi).not.toHaveBeenCalled();

    expect(await baseStore.getState().relire()).toBe('ok');
    expect(b.store.getState().bloqueJusquaRelecture).toBe(false);
    expect(b.store.getState().messageIncertain).toBeNull();
    expect(b.store.getState().dernierResultat).toBeNull();
    expect(b.store.getState().saisie?.dureeConservation.texte).toBe('36');
  });

  it('écriture qui avait eu lieu : après relecture, plus aucun changement', async () => {
    const b = await rendreIncertain(true);
    await b.store.getState().relireBase();
    expect(b.store.getState().bloqueJusquaRelecture).toBe(false);
    expect(b.store.getState().edition?.origine.dureeConservation).toEqual(renseigne(36));
    expect(b.store.getState().controler()?.changements).toEqual([]);
  });

  it('accusé perdu, écriture faite : succès retrouvé, panneau fermé, verrou libéré', async () => {
    const b = await creerBanc();
    b.store.getState().changer('dureeConservation', '36');
    b.etat.regle = b.panneUneFois(true);
    expect((await b.store.getState().valider())?.type).toBe('enregistree');
    b.etat.regle = null;
    const s = b.store.getState();
    expect(s.dernierResultat).toEqual({
      type: 'succes',
      message: 'Attributs enregistrés (retrouvé après une coupure)',
      ligne: b.ligne,
    });
    expect(s.edition).toBeNull();
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    expect(b.especeAffichee()).toEqual(await b.attributsEnregistres());
    expect(b.especeAffichee().dureeConservation).toEqual(renseigne(36));
  });

  it('accusé perdu, écriture non faite : refus, saisie gardée, second essai réussi', async () => {
    const b = await creerBanc();
    b.store.getState().changer('dureeConservation', '36');
    b.etat.regle = b.panneUneFois(false);
    expect(await b.store.getState().valider()).toMatchObject({
      type: 'refusee',
      code: 'injoignable',
    });
    b.etat.regle = null;
    expect(b.store.getState().edition).not.toBeNull();
    expect(b.store.getState().saisie?.dureeConservation.texte).toBe('36');
    expect((await b.depot.charger()).seq).toBe(b.base.seq);
    expect(b.especeAffichee().dureeConservation).toEqual(renseigne(12));
    expect((await b.store.getState().valider())?.type).toBe('enregistree');
    expect((await b.attributsEnregistres()).dureeConservation).toEqual(renseigne(36));
  });

  it('vider : une écriture, la valeur est relue « non renseigné », le reste inchangé', async () => {
    const b = await creerBanc();
    const avant = b.especeAffichee();
    b.store.getState().vider('dureeConservation');
    expect((await b.store.getState().valider())?.type).toBe('enregistree');
    expect((await b.depot.charger()).seq).toBe(b.base.seq + 1);
    expect(await b.attributsEnregistres()).toEqual({
      ...avant,
      dureeConservation: { etat: 'non_renseigne' },
    });
  });
});
