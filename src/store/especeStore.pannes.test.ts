import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerBancEspece } from '../../tests/fabriques/bancEspece';
import { avecEspeces } from '../../tests/fixtures/attributsV2';
import { MESSAGE_INTERROMPU_ESPECE } from '../base/enregistrerEspece';
import type { CleAttribut } from '../domaine/especes/attributs';
import type { ValeurCellule } from '../domaine/modele/types';
import type { AttributsEspece } from '../domaine/modele/typesV2';
import { MESSAGE_VALEUR_CHANGEE, modifierEspece } from '../domaine/xlsx/modifierEspece';
import type { EtatCapacite, NomCapacite, Plateforme } from '../plateforme/types';
import { baseStore } from './baseStore';
import { creerEspeceStore, especeEnAttente, MESSAGE_NON_RETROUVEE } from './especeStore';
import type { SortModification } from './especeStore';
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

const sort = (ligne: number, issue: SortModification['issue'], espece = ALPHA) => ({
  issue,
  ligne,
  espece,
  lu: false,
});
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

  it('blocage et message ; valider refusé localement ; une relecture réussie le lève et dit que rien n’est écrit', async () => {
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
    expect(b.store.getState().dernierResultat).toMatchObject({
      type: 'refus',
      message: MESSAGE_NON_RETROUVEE,
      ligne: b.ligne,
    });
    expect(b.store.getState().saisie?.dureeConservation.texte).toBe('36');
  });

  it('écriture qui avait eu lieu : après relecture, panneau fermé, succès dit', async () => {
    const b = await rendreIncertain(true);
    await b.store.getState().relireBase();
    expect(b.store.getState().bloqueJusquaRelecture).toBe(false);
    expect(b.store.getState().edition).toBeNull();
    expect(b.store.getState().dernierResultat).toBeNull();
    expect(b.store.getState().sorts).toEqual([sort(b.ligne, 'ecrite')]);
    expect(b.especeAffichee().dureeConservation).toEqual(renseigne(36));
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

describe('especeStore : la relecture dit ce qu’il en est (10.1 D-08)', () => {
  type Banc = Awaited<ReturnType<typeof creerBanc>>;

  async function rendreIncertain(ecrite: boolean) {
    const b = await creerBanc();
    b.store.getState().changer('dureeConservation', '36');
    b.etat.regle = b.panneUneFois(ecrite);
    vi.spyOn(b.depot, 'charger').mockRejectedValueOnce(new Error('réseau'));
    expect((await b.store.getState().valider())?.type).toBe('incertaine');
    b.etat.regle = null;
    return b;
  }

  const chemins = [
    ['le panneau', (b: Banc) => b.store.getState().relireBase()],
    ['un autre bouton', () => baseStore.getState().relire()],
  ] as const;

  /** La prochaine relecture rend la base du dépôt, avec cette liste d'espèces. */
  async function relireAvec(
    b: Banc,
    changer: (especes: readonly AttributsEspece[]) => AttributsEspece[],
  ) {
    const reel = await b.depot.charger();
    vi.spyOn(b.depot, 'charger').mockResolvedValueOnce({
      ...reel,
      classeurV2: {
        ...reel.classeurV2,
        attributsEspeces: changer(reel.classeurV2.attributsEspeces),
      },
    });
  }

  it.each(chemins)('écriture faite, relue par %s : panneau fermé, succès', async (_, relire) => {
    const b = await rendreIncertain(true);
    expect(await relire(b)).toBe('ok');
    expect(b.store.getState()).toMatchObject({
      edition: null,
      saisie: null,
      bloqueJusquaRelecture: false,
      messageIncertain: null,
      modificationIncertaine: null,
      dernierResultat: null,
      sorts: [sort(b.ligne, 'ecrite')],
    });
  });

  it.each(chemins)(
    'écriture non faite, relue par %s : saisie gardée, refus, second essai réussi',
    async (_, relire) => {
      const b = await rendreIncertain(false);
      await b.changeAilleurs('seuilMinimal', 42);
      expect(await relire(b)).toBe('ok');
      const s = b.store.getState();
      expect(s.bloqueJusquaRelecture).toBe(false);
      expect(s.modificationIncertaine).toBeNull();
      expect(s.dernierResultat).toEqual({
        type: 'refus',
        message: MESSAGE_NON_RETROUVEE,
        ligne: b.ligne,
      });
      expect(especeEnAttente(s)).toBe(true);
      expect(s.sorts).toEqual([]);
      expect(s.edition?.origine.seuilMinimal).toEqual(renseigne(42));
      expect(s.saisie?.dureeConservation.texte).toBe('36');
      expect((await s.valider())?.type).toBe('enregistree');
      expect((await b.attributsEnregistres()).dureeConservation).toEqual(renseigne(36));
    },
  );

  /** Échange le contenu de la ligne de l'espèce et d'une ligne voisine. */
  const echanger = (ligne: number) => (especes: readonly AttributsEspece[]) => {
    const ici = especes.find((e) => e.ligne === ligne)!;
    const autre = especes.find((e) => e.ligne !== ligne)!;
    return especes.map((e) =>
      e === ici ? { ...autre, ligne } : e === autre ? { ...ici, ligne: autre.ligne } : e,
    );
  };

  it.each([
    ['espèces échangées, modification écrite', true, echanger],
    [
      'code changé',
      false,
      (ligne: number) => (especes: readonly AttributsEspece[]) =>
        especes.map((e) => (e.ligne === ligne ? { ...e, code: 'ZZZ' } : e)),
    ],
    [
      'ligne disparue',
      false,
      (ligne: number) => (especes: readonly AttributsEspece[]) =>
        especes.filter((e) => e.ligne !== ligne),
    ],
  ])('%s : à vérifier, jamais « pas enregistrée »', async (_, ecrite, changer) => {
    const b = await rendreIncertain(ecrite);
    await relireAvec(b, changer(b.ligne));
    expect(await b.store.getState().relireBase()).toBe('ok');
    expect(b.store.getState()).toMatchObject({
      edition: null,
      saisie: null,
      bloqueJusquaRelecture: false,
      modificationIncertaine: null,
      dernierResultat: null,
      sorts: [sort(b.ligne, 'a_verifier')],
    });
  });

  it('relecture en repli, en échec ou périmée : rien ne change, le résultat est rendu', async () => {
    const b = await rendreIncertain(true);
    const reel = await b.depot.charger();
    const charger = vi.spyOn(b.depot, 'charger');
    const attendreInchange = () => {
      const s = b.store.getState();
      expect(s.bloqueJusquaRelecture).toBe(true);
      expect(s.messageIncertain).toBe(MESSAGE_INTERROMPU_ESPECE);
      expect(s.dernierResultat?.message).toBe(MESSAGE_INTERROMPU_ESPECE);
      expect(s.saisie?.dureeConservation.texte).toBe('36');
    };
    charger.mockRejectedValueOnce(new Error('réseau'));
    expect(await b.store.getState().relireBase()).toBe('echec');
    attendreInchange();
    charger.mockResolvedValueOnce({ ...reel, seq: b.base.seq - 1 });
    expect(await b.store.getState().relireBase()).toBe('perimee');
    attendreInchange();
    charger.mockResolvedValueOnce({ ...reel, repli: true });
    expect(await b.store.getState().relireBase()).toBe('repli');
    attendreInchange();
  });

  it.each([true, false])(
    'saisie abandonnée, autre espèce ouverte (écrite : %s) : sa saisie n’est pas touchée',
    async (ecrite) => {
      const b = await rendreIncertain(ecrite);
      b.store.getState().fermer();
      b.store.setState({ dernierResultat: null });
      const autre = b.base.classeurV2.attributsEspeces.find((a) => a.espece !== ALPHA)!;
      b.store.getState().ouvrir(autre.ligne);
      b.store.getState().changer('famille', 'Famille gardée');
      const { edition, saisie } = b.store.getState();
      expect(await baseStore.getState().relire()).toBe('ok');
      expect(b.store.getState().edition).toBe(edition);
      expect(b.store.getState().saisie).toBe(saisie);
      expect(b.store.getState().dernierResultat).toBeNull();
      expect(b.store.getState().sorts).toEqual([sort(b.ligne, ecrite ? 'ecrite' : 'non_ecrite')]);
      expect(especeEnAttente(b.store.getState())).toBe(false);
    },
  );

  /** Saisie annulée, puis relue : le sort est posé, plus rien n'est ouvert. */
  async function sortPose(issue: SortModification['issue']) {
    const b = await rendreIncertain(issue === 'ecrite');
    b.store.getState().fermer();
    b.store.setState({ dernierResultat: null });
    if (issue === 'a_verifier') await relireAvec(b, echanger(b.ligne));
    await baseStore.getState().relire();
    expect(b.store.getState().sorts).toEqual([sort(b.ligne, issue)]);
    const especes = () => {
      const e = baseStore.getState().etat;
      return e.statut === 'pret' ? e.base.classeurV2.attributsEspeces : [];
    };
    const ligneDe = (alpha: boolean) =>
      especes().find((e) => (e.espece === ALPHA) === alpha)!.ligne;
    return { ...b, sorts: () => b.store.getState().sorts, ligneDe };
  }

  it.each(['ecrite', 'non_ecrite', 'a_verifier'] as const)(
    'sort « %s » : reste quand une autre espèce est ouverte, enregistrée, abandonnée',
    async (issue) => {
      const b = await sortPose(issue);
      const attendu = [sort(b.ligne, issue)];
      b.store.getState().ouvrir(b.ligneDe(false));
      expect(b.store.getState().edition).not.toBeNull();
      expect(b.sorts()).toEqual(attendu);
      b.store.getState().changer('seuilMinimal', '77');
      // La base de ce banc n'a pas échangé ses lignes : l'écriture est refusée si l'espèce a bougé.
      const ecrit = (await b.store.getState().valider())?.type;
      expect(ecrit).toBe(issue === 'a_verifier' ? 'refusee' : 'enregistree');
      expect(b.sorts()).toEqual(attendu);
      b.store.getState().abandonner();
      expect(b.sorts()).toEqual(attendu);
      b.store.getState().oublierSort('Une autre');
      expect(b.sorts()).toEqual(attendu);
      b.store.getState().oublierSort(ALPHA);
      expect(b.sorts()).toEqual([]);
    },
  );

  it.each([
    ['ecrite', []],
    ['non_ecrite', []],
    ['a_verifier', ['a_verifier']],
  ] as const)(
    'sort « %s », la même espèce rouverte : seul « à vérifier » attend « Compris »',
    async (issue, restent) => {
      const b = await sortPose(issue);
      b.store.getState().ouvrir(b.ligneDe(true));
      expect(b.store.getState().edition?.origine.espece).toBe(ALPHA);
      expect(b.sorts().map((s) => s.issue)).toEqual(restent);
    },
  );

  it('« à vérifier » : une modification réussie de la même espèce le remplace', async () => {
    const b = await sortPose('a_verifier');
    // La base réelle du banc, où l'espèce est à sa place d'origine.
    await baseStore.getState().relire();
    b.store.getState().ouvrir(b.ligneDe(true));
    b.store.getState().changer('seuilMinimal', '77');
    expect((await b.store.getState().valider())?.type).toBe('enregistree');
    expect(b.sorts()).toEqual([]);
  });

  it('un nouveau sort s’ajoute à celui d’une autre espèce ; un sort lu lui cède la place', async () => {
    const b = await rendreIncertain(false);
    b.store.getState().fermer();
    const autre = { ...sort(9, 'a_verifier', 'Alia fictiva') };
    const lue = { ...sort(8, 'ecrite', 'Exemplum fictum') };
    b.store.setState({ dernierResultat: null, sorts: [autre, lue] });
    b.store.getState().marquerSortLu('Exemplum fictum');
    expect(b.store.getState().sorts).toEqual([autre, { ...lue, lu: true }]);
    await baseStore.getState().relire();
    expect(b.store.getState().sorts).toEqual([autre, sort(b.ligne, 'non_ecrite')]);
  });
});
