import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { miniV2Signee } from '../../tests/fixtures/baseV2';
import { creerDepot } from '../base/depot';
import { MESSAGE_BASE_EN_REPLI } from '../base/erreurs';
import { creerDepotReception, type DepotReception } from '../base/reception';
import type { AnnexeLue, BaseChargee, VersionBase } from '../base/types';
import { creerFauxMoteur } from '../domaine/image/fauxMoteur';
import {
  creerClaudeFactice,
  type ClaudeFactice,
  type OptionsFactice,
} from '../plateforme/factice/creerClaudeFactice';
import type { EtatCapacite, NomCapacite, Plateforme } from '../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import { creerReceptionStore, PAUSE_ECRITURE_MS, PLAFOND_LECTURE_PAR_CLIC } from './receptionStore';
import { ErreurDepot } from '../base/erreurs';
import {
  CODE_LOT_ABSENT_APRES_RETOUR,
  enregistrerFiche,
  lotEnregistreAbsent,
  MESSAGE_A_VERIFIER,
  MESSAGE_NUMERO_PRIS,
  MESSAGE_DEJA_TRAITEE,
} from '../base/enregistrerFiche';
import { MESSAGES_DEPOT } from '../base/erreurs';
import type { FicheReception } from '../base/reception';
import type { PanneFactice, OperationFactice } from '../plateforme/factice/creerClaudeFactice';

const MAINTENANT = new Date('2026-12-07T09:00:00Z');
const LUE = {
  fiche_lisible: true,
  champs: {
    espece: { brut: 'Genre-test alpha', valeur: 'Genre-test alpha', confiance: 'sur' },
    masse_brute: { brut: '1,25', valeur: '1.25', confiance: 'a_verifier' },
  },
};
const SAISIE_OK = {
  espece: 'GTA',
  dateReception: '03/12/26',
  commune: 'Commune Test 1',
  site: 'Site Test A',
  client: 'Client Test X',
  collecteur: 'Collecteur Test',
  masseBrute: '1,25',
  masseBruteUnite: 'kg',
  masseTriee: '900',
  masseTrieeUnite: 'g',
  remarques: 'Fiche fictive',
} as const;

let mini: Uint8Array;
beforeAll(async () => {
  mini = await miniV2Signee();
});
// Stores créés par les tests : rendus inactifs après chaque test, pour qu'un store d'un test passé
// ne réexamine pas sa file quand un test suivant change de version (04.5 C2).
const vivants: ReturnType<typeof creerReceptionStore>[] = [];
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const s of vivants.splice(0)) s.setState({ statut: 'inactif' });
  baseStore.setState({ ecritureEnCours: null });
});

const jpeg = (nom: string): File =>
  new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4])], nom, { type: 'image/jpeg' });
const heic = (nom: string): File =>
  new File(
    [new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0, 0, 0, 0])],
    nom,
  );

interface Banc {
  claude: ClaudeFactice;
  plateforme: Plateforme;
  reception: DepotReception;
  store: ReturnType<typeof creerReceptionStore>;
  demarrer(): Promise<void>;
}

async function plateformeDe(
  claude: ClaudeFactice,
  sans: readonly NomCapacite[] = [],
): Promise<Plateforme> {
  const noms: NomCapacite[] = ['sample', 'assets', 'db', 'downloads'];
  const capacites = Object.fromEntries(
    noms.map((nom): [NomCapacite, EtatCapacite] => [
      nom,
      { nom, statut: sans.includes(nom) ? 'absente' : 'disponible' },
    ]),
  ) as Plateforme['capacites'];
  const sample = sans.includes('sample') ? null : await claude.use('sample');
  const limites = sample ? await sample.limits() : null;
  return {
    mode: 'factice',
    capacites,
    sample,
    assets: sans.includes('assets') ? null : await claude.use('assets'),
    db: sans.includes('db') ? null : await claude.use('db'),
    downloads: null,
    lireAssetTexte: (id) => claude.lireTexte(id),
    lireAssetBlob: (id) => claude.lireBlob(id),
    limitesSample: limites
      ? {
          maxPromptBytes: limites.maxPromptBytes,
          imagesMax: limites.images?.maxCount ?? null,
          modelTiers: limites.modelTiers ?? null,
        }
      : null,
  };
}

async function creerBanc(
  options: OptionsFactice = {},
  sans: readonly NomCapacite[] = [],
): Promise<Banc & { moteur: ReturnType<typeof creerFauxMoteur> }> {
  const claude = creerClaudeFactice({ maintenant: () => MAINTENANT.getTime(), ...options });
  const db = (await claude.use('db'))!;
  const assets = (await claude.use('assets'))!;
  const absente = async (): Promise<AnnexeLue> => 'absente';
  const depot = creerDepot({
    db,
    assets,
    lireAssetTexte: (id) => claude.lireTexte(id),
    lireAnnexe: absente,
    horloge: () => MAINTENANT,
    idOnglet: 'onglet-A',
    attendre: async () => undefined,
  });
  await depot.enregistrer(mini, { seqCharge: null, origine: 'amorcage' });
  await baseStore.getState().demarrer(depot, db);
  const plateforme = await plateformeDe(claude, sans);
  const reception = creerDepotReception({ db, assets, horloge: () => MAINTENANT });
  const store = creerReceptionStore();
  vivants.push(store);
  const moteur = creerFauxMoteur();
  return {
    claude,
    plateforme,
    reception,
    store,
    moteur,
    demarrer: () =>
      store.getState().demarrer({
        plateforme,
        reception: sans.includes('db') ? null : reception,
        moteur,
        horloge: () => MAINTENANT,
      }),
  };
}

const lues = (b: { store: ReturnType<typeof creerReceptionStore> }, statut: string) =>
  b.store.getState().fiches.filter((f) => f.statut === statut);

describe('receptionStore : démarrage', () => {
  it('relit la file, reprend les fiches « enregistrement », sans aucun appel à sample', async () => {
    const b = await creerBanc();
    const bloquee = await b.reception.creer({ source: 'manuelle', photo: null });
    await b.reception.ecrire({
      ...bloquee,
      statut: 'enregistrement',
      journal: {
        numeroRetenu: '269999',
        especeEcrite: 'Espèce fictive',
        dateReceptionSerie: 46000,
        seqAvant: 1,
        debuteLe: MAINTENANT.toISOString(),
      },
    });
    await b.demarrer();
    const s = b.store.getState();
    expect(s.statut).toBe('pret');
    expect(s.fiches).toHaveLength(1);
    expect(s.fiches[0]?.statut).toBe('a_valider');
    // D-06 : le journal est conservé à la remise à valider (test adapté, il attendait null).
    expect(s.fiches[0]?.journal).not.toBeNull();
    expect(b.claude.appelsSample()).toHaveLength(0);
  });

  it('retrouve les fiches et leurs indices au redémarrage', async () => {
    const b = await creerBanc({ reponsesSample: () => LUE });
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    await b.store.getState().lireFichesRestantes();
    const autre = creerReceptionStore();
    vivants.push(autre);
    await autre.getState().demarrer({
      plateforme: b.plateforme,
      reception: b.reception,
      moteur: b.moteur,
      horloge: () => MAINTENANT,
    });
    const f = autre.getState().fiches[0];
    expect(f?.statut).toBe('a_valider');
    expect(autre.getState().indices[f?.id ?? '']?.espece?.confiance).toBe('sur');
  });

  it('sans db : file vide, prête, saisie manuelle refusée avec sa raison', async () => {
    const b = await creerBanc({}, ['db']);
    await b.demarrer();
    expect(b.store.getState().statut).toBe('pret');
    expect(b.store.getState().disponibilites.saisieManuelle.permis).toBe(false);
    await expect(b.store.getState().creerFicheManuelle()).rejects.toThrow(/conserv/);
  });
});

describe('receptionStore : file illisible et chargement (04.5 C1 C6)', () => {
  it('store neuf non démarré : rien ne parle de stockage, tout est refusé « Chargement de votre base… »', () => {
    const store = creerReceptionStore();
    const d = store.getState().disponibilites;
    for (const p of Object.values(d)) {
      expect(p.permis).toBe(false);
      expect(p.raison ?? '').not.toMatch(/stockage/);
    }
    expect(d.ajoutPhoto.raison).toBe('Chargement de votre base…');
    expect(d.saisieManuelle.raison).toBe('Chargement de votre base…');
    expect(d.enregistrement.raison).toBe('Chargement de votre base…');
  });

  it('file illisible : statut erreur, ajout et saisie refusés, puis « Réessayer » relit la file', async () => {
    const b = await creerBanc();
    const existante = await b.reception.creer({ source: 'manuelle', photo: null });
    vi.spyOn(b.reception, 'lister').mockRejectedValueOnce(new Error('panne'));
    await b.demarrer();
    const s = b.store.getState();
    expect(s.statut).toBe('erreur');
    expect(s.disponibilites.ajoutPhoto.permis).toBe(false);
    expect(s.disponibilites.saisieManuelle.permis).toBe(false);
    expect(s.disponibilites.ajoutPhoto.raison).toMatch(/fiches en cours/);
    expect(s.disponibilites.saisieManuelle.raison).toMatch(/fiches en cours/);
    const r = await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    expect(r.ajoutees).toBe(0);
    expect(r.refus).toHaveLength(1);
    await expect(b.store.getState().creerFicheManuelle()).rejects.toThrow(/fiches en cours/);

    await b.store.getState().reessayerFile();
    expect(b.store.getState().statut).toBe('pret');
    expect(b.store.getState().fiches.map((f) => f.id)).toEqual([existante.id]);
    expect(b.store.getState().disponibilites.ajoutPhoto.permis).toBe(true);
    vi.restoreAllMocks();
  });

  it('file en cours de lecture : ajout refusé avec une raison de lecture', async () => {
    const b = await creerBanc();
    let liberer: () => void = () => undefined;
    const original = b.reception.lister.bind(b.reception);
    vi.spyOn(b.reception, 'lister').mockImplementationOnce(
      () =>
        new Promise((resolve, reject) => {
          liberer = () => void original().then(resolve, reject);
        }),
    );
    const demarrage = b.demarrer();
    await vi.waitFor(() => expect(b.store.getState().statut).toBe('chargement'));
    expect(b.store.getState().disponibilites.ajoutPhoto).toEqual({
      permis: false,
      raison: 'Lecture de vos fiches en cours…',
    });
    liberer();
    await demarrage;
    expect(b.store.getState().disponibilites.ajoutPhoto.permis).toBe(true);
    vi.restoreAllMocks();
  });
});

describe('receptionStore : ajout de photos', () => {
  it('3 JPEG : 3 archives téléversées en image/jpeg, 3 fiches « à lire »', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const r = await b.store.getState().ajouterPhotos([jpeg('a.jpg'), jpeg('b.jpg'), jpeg('c.jpg')]);
    expect(r).toEqual({ ajoutees: 3, refus: [] });
    expect(lues(b, 'a_lire')).toHaveLength(3);
    const dedies = b.claude.inspecter().assets.filter((a) => a.contentType === 'image/jpeg');
    expect(dedies).toHaveLength(3);
  });

  it('un HEIC est refusé avec son message, aucune fiche créée', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const r = await b.store.getState().ajouterPhotos([heic('h.heic')]);
    expect(r.ajoutees).toBe(0);
    expect(r.refus[0]?.nom).toBe('h.heic');
    expect(r.refus[0]?.message).toMatch(/HEIC/);
    expect(b.store.getState().fiches).toHaveLength(0);
  });

  it('12 photos : 12 fiches « à lire », aucun plafond à l’ajout', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const fichiers = Array.from({ length: 12 }, (_, i) => jpeg(`p${i}.jpg`));
    const r = await b.store.getState().ajouterPhotos(fichiers);
    expect(r.ajoutees).toBe(12);
    expect(lues(b, 'a_lire')).toHaveLength(12);
  });

  it('sans assets : refus avec la raison, aucun appel', async () => {
    const b = await creerBanc({}, ['assets']);
    await b.demarrer();
    const r = await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    expect(r.ajoutees).toBe(0);
    expect(r.refus[0]?.message).toMatch(/lecture seule/);
  });
});

describe('receptionStore : lecture séquentielle', () => {
  it('12 fiches, un clic : 10 appels séquentiels, 2 restent « à lire », un second clic lit les 2', async () => {
    let termines = 0;
    let parallele = false;
    const claudeRef: { c: ClaudeFactice | null } = { c: null };
    const b = await creerBanc({
      delaiSampleMs: 1,
      reponsesSample: () => {
        // Appel terminé : aucun autre ne doit avoir démarré avant lui.
        if ((claudeRef.c?.appelsSample().length ?? 0) !== termines + 1) parallele = true;
        termines += 1;
        return LUE;
      },
    });
    claudeRef.c = b.claude;
    await b.demarrer();
    await b.store.getState().ajouterPhotos(Array.from({ length: 12 }, (_, i) => jpeg(`p${i}.jpg`)));
    expect(b.claude.appelsSample()).toHaveLength(0);

    await b.store.getState().lireFichesRestantes();
    expect(PLAFOND_LECTURE_PAR_CLIC).toBe(10);
    expect(b.claude.appelsSample()).toHaveLength(10);
    expect(lues(b, 'a_lire')).toHaveLength(2);
    expect(lues(b, 'a_valider')).toHaveLength(10);
    expect(b.claude.appelsSample().every((a) => a.cache === false)).toBe(true);

    await b.store.getState().lireFichesRestantes();
    expect(b.claude.appelsSample()).toHaveLength(12);
    expect(lues(b, 'a_lire')).toHaveLength(0);
    expect(parallele).toBe(false);
  });

  it('arreter() annule l’appel en cours : fiche « à lire », aucune erreur affichée', async () => {
    const b = await creerBanc({ delaiSampleMs: 5000, reponsesSample: () => LUE });
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg'), jpeg('b.jpg')]);
    const lecture = b.store.getState().lireFichesRestantes();
    await vi.waitFor(() => expect(b.claude.appelsSample()).toHaveLength(1));
    expect(b.store.getState().lectureEnCours).toBe(true);
    expect(b.store.getState().enLecture).not.toBeNull();
    b.store.getState().arreter();
    await lecture;
    const s = b.store.getState();
    expect(b.claude.appelsSample()).toHaveLength(1);
    expect(lues(b, 'a_lire')).toHaveLength(2);
    expect(s.arret).toBeNull();
    expect(s.lectureEnCours).toBe(false);
    expect(s.enLecture).toBeNull();
  });

  it('lecture réussie : « à valider » avec lecture (niveau, mode), saisie et indices', async () => {
    const b = await creerBanc({ reponsesSample: () => LUE });
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    await b.store.getState().lireFichesRestantes();
    const f = lues(b, 'a_valider')[0];
    expect(f?.lecture?.niveau).toBe('default');
    expect(f?.lecture?.mode).toBe('bandeaux');
    expect(f?.saisie.textes.espece).toBe('Genre-test alpha');
    const indice = b.store.getState().indices[f?.id ?? '']?.masseBrute;
    expect(indice?.confiance).toBe('a_verifier');
  });

  it('rate_limited : file arrêtée (quota), fiche « à lire », aucun autre appel', async () => {
    const b = await creerBanc({ erreurs: { sample: 'rate_limited' } });
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg'), jpeg('b.jpg'), jpeg('c.jpg')]);
    await b.store.getState().lireFichesRestantes();
    expect(b.claude.appelsSample()).toHaveLength(1);
    expect(b.store.getState().arret?.raison).toBe('quota');
    expect(b.store.getState().arret?.message).toMatch(/Saisir à la main/);
    expect(lues(b, 'a_lire')).toHaveLength(3);
  });

  it.each(['session_expired', 'upstream_error'] as const)(
    '%s : file arrêtée sans réessai',
    async (code) => {
      const b = await creerBanc({ erreurs: { sample: code } });
      await b.demarrer();
      await b.store.getState().ajouterPhotos([jpeg('a.jpg'), jpeg('b.jpg')]);
      await b.store.getState().lireFichesRestantes();
      expect(b.claude.appelsSample()).toHaveLength(1);
      expect(b.store.getState().arret).not.toBeNull();
      expect(lues(b, 'a_lire')).toHaveLength(2);
    },
  );

  it('invalid_json : fiche en saisie manuelle, photo conservée, la file continue', async () => {
    const b = await creerBanc({ erreurs: { sample: 'invalid_json' } });
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg'), jpeg('b.jpg')]);
    await b.store.getState().lireFichesRestantes();
    const fiches = lues(b, 'a_valider');
    expect(fiches).toHaveLength(2);
    expect(fiches[0]?.erreurLecture).toBe('invalid_json');
    expect(fiches[0]?.photo).not.toBeNull();
    expect(fiches[0]?.lecture).toBeNull();
    expect(b.store.getState().arret).toBeNull();
  });

  it('réponse hors schéma : saisie manuelle', async () => {
    const b = await creerBanc({ reponsesSample: () => ({ n_importe: 'quoi' }) });
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    await b.store.getState().lireFichesRestantes();
    expect(lues(b, 'a_valider')[0]?.erreurLecture).toBe('schema_invalide');
  });

  it('image_rejected : saisie manuelle, photo conservée', async () => {
    const b = await creerBanc({ erreurs: { sample: 'image_rejected' } });
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    await b.store.getState().lireFichesRestantes();
    const f = lues(b, 'a_valider')[0];
    expect(f?.erreurLecture).toBe('image_rejected');
    expect(f?.photo).not.toBeNull();
  });

  it('relire : aucun appel tant qu’on ne le demande pas, un appel sur demande', async () => {
    const b = await creerBanc({ reponsesSample: () => LUE });
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    await b.store.getState().lireFichesRestantes();
    expect(b.claude.appelsSample()).toHaveLength(1);
    await b.store.getState().lireFichesRestantes();
    expect(b.claude.appelsSample()).toHaveLength(1);
    await b.store.getState().relire(lues(b, 'a_valider')[0]?.id ?? '');
    expect(b.claude.appelsSample()).toHaveLength(2);
  });

  it('sans sample : lecture sans effet, saisie manuelle possible', async () => {
    const b = await creerBanc({}, ['sample']);
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    await b.store.getState().lireFichesRestantes();
    expect(b.claude.appelsSample()).toHaveLength(0);
    expect(lues(b, 'a_lire')).toHaveLength(1);
    expect(b.store.getState().disponibilites.lecture.permis).toBe(false);
    const id = await b.store.getState().creerFicheManuelle();
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('a_valider');
  });

  it('niveau complexe réglé : sample reçoit modelTier complex ; refusé si non proposé', async () => {
    const b = await creerBanc({ reponsesSample: () => LUE });
    await b.demarrer();
    await b.store.getState().changerNiveau('complex');
    await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    await b.store.getState().lireFichesRestantes();
    expect(b.claude.appelsSample()[0]?.modelTier).toBe('complex');
    expect(lues(b, 'a_valider')[0]?.lecture?.niveau).toBe('complex');

    const c = await creerBanc({ modelTiers: ['default', 'quick'] });
    await c.demarrer();
    await c.store.getState().changerNiveau('complex');
    expect(c.store.getState().niveau).toBe('default');
  });

  it('basculerManuelle : une fiche « à lire » passe en saisie à la main', async () => {
    const b = await creerBanc();
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    const id = lues(b, 'a_lire')[0]?.id ?? '';
    b.store.getState().basculerManuelle(id);
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('a_valider');
  });
});

describe('receptionStore : saisie, validation, rejet', () => {
  it('fiche manuelle : « à valider » sans photo, contrôlée avec la file', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    const f = b.store.getState().fiches.find((x) => x.id === id);
    expect(f).toMatchObject({ source: 'manuelle', statut: 'a_valider', photo: null });
    const controle = b.store.getState().controler(id);
    expect(controle?.pret).toBe(false);
    expect(b.store.getState().controler('inconnu')).toBeNull();
  });

  it('controler sur les listes v2 : une commune hors liste est signalée sur le champ commune', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    const saisie = b.store.getState().fiches[0]!.saisie;
    b.store
      .getState()
      .modifierSaisie(id, { ...saisie, textes: { ...SAISIE_OK, commune: 'Zzzzz Inconnue' } });
    const controle = b.store.getState().controler(id);
    expect(controle?.pret).toBe(false);
    expect(controle?.problemes.some((p) => p.champ === 'commune')).toBe(true);
    b.store.getState().modifierSaisie(id, { ...saisie, textes: { ...SAISIE_OK } });
    const ok = b.store.getState().controler(id);
    expect(ok?.pret).toBe(true);
    expect(ok?.identifiant).toMatch(/^GTA-[0-9]{6}$/);
  });

  it('modifierSaisie : mémoire immédiate, un seul set db après 600 ms de calme', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    vi.useFakeTimers();
    const ecrire = vi.spyOn(b.reception, 'ecrire');
    const base = b.store.getState().fiches[0]!.saisie;
    for (const espece of ['G', 'GT', 'GTA']) {
      b.store.getState().modifierSaisie(id, { ...base, textes: { espece } });
    }
    expect(b.store.getState().fiches[0]?.saisie.textes.espece).toBe('GTA');
    expect(b.store.getState().nonSauvegardees.has(id)).toBe(true);
    await vi.advanceTimersByTimeAsync(599);
    expect(ecrire).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2);
    expect(ecrire).toHaveBeenCalledTimes(1);
    expect(b.store.getState().nonSauvegardees.has(id)).toBe(false);
  });

  it('échec db : la fiche est marquée non sauvegardée, la saisie reste en mémoire', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    vi.spyOn(b.reception, 'ecrire').mockRejectedValue(new Error('indisponible'));
    const base = b.store.getState().fiches[0]!.saisie;
    b.store.getState().modifierSaisie(id, { ...base, textes: { espece: 'GTA' } });
    await b.store.getState().sauverMaintenant(id);
    expect(b.store.getState().nonSauvegardees.has(id)).toBe(true);
    expect(b.store.getState().fiches[0]?.saisie.textes.espece).toBe('GTA');
  });

  it('valider : ligne écrite dans TabStock, base remplacée, fiche « enregistrée »', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const avant = (baseStore.getState().etat as { base: { classeurV2: { lots: unknown[] } } }).base
      .classeurV2.lots.length;
    const id = await b.store.getState().creerFicheManuelle();
    const base = b.store.getState().fiches[0]!.saisie;
    b.store.getState().modifierSaisie(id, { ...base, textes: { ...SAISIE_OK } });
    const issue = await b.store.getState().valider(id);
    expect(issue.type).toBe('enregistree');
    const apres = (baseStore.getState().etat as { base: { classeurV2: { lots: unknown[] } } }).base
      .classeurV2.lots.length;
    expect(apres).toBe(avant + 1);
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('enregistree');
    expect(b.store.getState().enregistrementEnCours).toBeNull();
  });

  it('parcours cœur : photo → lecture → validation → lot relu', async () => {
    const champ = (valeur: string) => ({ brut: valeur, valeur, confiance: 'sur' });
    const lecture = {
      fiche_lisible: true,
      champs: {
        espece: champ('Genre-test alpha'),
        date_reception: champ('03/12/26'),
        client: champ('Client Test X'),
        commune: champ('Commune Test 1'),
        site: champ('Site Test A'),
        collecteur: champ('Collecteur Test'),
        masse_brute: champ('1,2'),
        masse_brute_unite: champ('kg'),
        nombre_sacs: champ('3'),
        masse_triee: champ('850'),
        masse_triee_unite: champ('g'),
        remarques: champ('Fiche fictive'),
        date_comptage: champ('04/12/26'),
        resultat_comptage: champ('120'),
        date_germination: champ('05/12/26'),
        resultat_germination: champ('85'),
        lieu_stockage: champ('Armoire Test'),
      },
    };
    const b = await creerBanc({ reponsesSample: () => lecture });
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('fiche.jpg')]);
    await b.store.getState().lireFichesRestantes();
    const lue = lues(b, 'a_valider')[0]!;
    expect(lue.saisie.textes.masseBrute).toBe('1,2');
    // Les champs toujours à vérifier sont repris tels que lus : l'utilisatrice les a confirmés sans les changer.
    const issue = await b.store.getState().valider(lue.id);
    expect(issue.type).toBe('enregistree');
    if (issue.type !== 'enregistree') return;
    const etat = baseStore.getState().etat;
    if (etat.statut !== 'pret') throw new Error('base attendue prête');
    const v2 = etat.base.classeurV2;
    const lot = v2.lots.find((l) => l.numeroLot === issue.numeroLot);
    expect(lot).toBeDefined();
    expect(lot?.ligne).toBe(issue.ligne);
    expect(lot?.espece).toBe('Genre-test alpha');
    expect(lot?.masseBruteG).toBe(1200);
    expect(lot?.masseTrieeG).toBe(850);
    expect(lot?.commune).toBe('Commune Test 1');
    expect(lot?.site).toBe('Site Test A');
    expect(lot?.nombreSacs).toBe(3);
    expect(lot?.lieuStockage).toBe('Armoire Test');
    const tests = v2.tests.filter((t) => t.identifiant === lot?.identifiant);
    expect(tests.some((t) => t.grainesParGramme === 120)).toBe(true);
    expect(
      tests.some((t) => t.tauxGermination !== null && Math.abs(t.tauxGermination - 0.85) < 1e-9),
    ).toBe(true);
  });

  it('valider refusé : la fiche reste « à valider », l’issue est rendue', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    const issue = await b.store.getState().valider(id);
    expect(issue.type).toBe('refusee');
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('a_valider');
  });

  it('deux validations simultanées : la seconde est refusée (verrou)', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const a = await b.store.getState().creerFicheManuelle();
    const c = await b.store.getState().creerFicheManuelle();
    const base = b.store.getState().fiches[0]!.saisie;
    for (const id of [a, c]) {
      b.store.getState().modifierSaisie(id, { ...base, textes: { ...SAISIE_OK } });
    }
    const [r1, r2] = await Promise.all([
      b.store.getState().valider(a),
      b.store.getState().valider(c),
    ]);
    expect(r1.type).toBe('enregistree');
    expect(r2).toMatchObject({ type: 'refusee', code: 'verrou_occupe' });
  });

  it('valider pendant une sortie : refus verrou_occupe, base inchangée', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    const base = b.store.getState().fiches[0]!.saisie;
    b.store.getState().modifierSaisie(id, { ...base, textes: { ...SAISIE_OK } });
    const seq = (baseStore.getState().etat as { base: { seq: number } }).base.seq;
    baseStore.setState({ ecritureEnCours: 'sortie' });
    const issue = await b.store.getState().valider(id);
    expect(issue).toMatchObject({
      type: 'refusee',
      code: 'verrou_occupe',
      message: MESSAGE_ECRITURE_EN_COURS,
    });
    expect((baseStore.getState().etat as { base: { seq: number } }).base.seq).toBe(seq);
    expect(baseStore.getState().ecritureEnCours).toBe('sortie');
  });

  it('valider libère le verrou commun après succès, refus et exception', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    await b.store.getState().valider(id); // refus de contrôle
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    const base = b.store.getState().fiches[0]!.saisie;
    b.store.getState().modifierSaisie(id, { ...base, textes: { ...SAISIE_OK } });
    await b.store.getState().valider(id); // succès
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    b.store.setState({ sauverMaintenant: () => Promise.reject(new Error('boum')) });
    await expect(b.store.getState().valider(id)).rejects.toThrow('boum');
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    expect(b.store.getState().enregistrementEnCours).toBeNull();
  });

  it('rejeter : statut « rejetée » en mémoire et en db', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    await b.store.getState().rejeter(id);
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('rejetee');
    const relue = await b.reception.lister();
    expect(relue.fiches.find((f) => f.id === id)?.statut).toBe('rejetee');
  });

  it('valider sans base ouverte : refus, jamais permissif', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    baseStore.setState({ etat: { statut: 'chargement' } });
    const issue = await b.store.getState().valider(id);
    expect(issue).toMatchObject({ type: 'refusee', code: 'capacite_absente' });
    expect(b.store.getState().disponibilites.enregistrement.permis).toBe(false);
  });

  it('base en repli : enregistrement refusé (lecture seule)', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const etat = baseStore.getState().etat;
    if (etat.statut !== 'pret') throw new Error('base attendue prête');
    baseStore.setState({ etat: { ...etat, base: { ...etat.base, repli: true } } });
    expect(b.store.getState().disponibilites.enregistrement).toEqual({
      permis: false,
      raison: MESSAGE_BASE_EN_REPLI,
    });
  });
});

type Regle = (op: OperationFactice, n: number, chemin?: string) => PanneFactice | null;

/** Banc dont les pannes se pilotent après le démarrage. */
async function bancAvecPannes(extra: OptionsFactice = {}) {
  const etat: { regle: Regle | null } = { regle: null };
  const b = await creerBanc({
    ...extra,
    pannes: { sur: (op, n, c) => etat.regle?.(op, n, c) ?? null },
  });
  await b.demarrer();
  const id = await b.store.getState().creerFicheManuelle();
  const saisie = b.store.getState().fiches[0]!.saisie;
  b.store.getState().modifierSaisie(id, { ...saisie, textes: { ...SAISIE_OK } });
  const uploads = () => b.claude.journal().filter((l) => l.startsWith('assets.upload')).length;
  const doc = () => b.claude.inspecter().docs[`reception/${id}`] as FicheReception;
  const lots = (numero: string) => {
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base attendue prête');
    return (e.base.classeurV2?.lots ?? []).filter((l) => l.numeroLot === numero).length;
  };
  return { b, etat, id, uploads, doc, lots };
}

const surPointeur =
  (apresEffet: boolean): Regle =>
  (op, _n, c) =>
    op === 'db.set' && c === 'base/pointeur' ? { code: 'unavailable', apresEffet } : null;

describe('receptionStore : fiche à l’issue incertaine (D-05)', () => {
  it('accusé perdu, puis nouveau clic sur Valider : aucun doublon, journal intact, vérification conclut', async () => {
    const { b, etat, id, uploads, doc, lots } = await bancAvecPannes();
    etat.regle = surPointeur(true);
    const premiere = await b.store.getState().valider(id);
    etat.regle = null;
    expect(premiere).toMatchObject({ type: 'refusee', code: 'injoignable' });
    expect(doc().statut).toBe('enregistrement');
    const journal = doc().journal;
    expect(journal).not.toBeNull();

    const envois = uploads();
    const seconde = await b.store.getState().valider(id);
    expect(seconde).toMatchObject({
      type: 'refusee',
      code: 'a_verifier',
      message: MESSAGE_A_VERIFIER,
    });
    expect(uploads()).toBe(envois);
    expect(doc().statut).toBe('enregistrement');
    expect(doc().journal).toEqual(journal);

    const verdict = await b.store.getState().verifierDansLaBase(id);
    expect(verdict).toMatchObject({ statut: 'enregistree', numeroLot: journal!.numeroRetenu });
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('enregistree');
    expect(lots(journal!.numeroRetenu)).toBe(1);
    expect(baseStore.getState().ecritureEnCours).toBeNull();
  });

  it('panne sans effet : vérification renvoie a_valider, journal conservé, une seule écriture au final', async () => {
    const { b, etat, id, doc, lots } = await bancAvecPannes();
    etat.regle = surPointeur(false);
    await b.store.getState().valider(id);
    etat.regle = null;
    expect(doc().statut).toBe('enregistrement');
    const journal = doc().journal;
    expect(await b.store.getState().verifierDansLaBase(id)).toEqual({ statut: 'a_valider' });
    expect(doc().statut).toBe('a_valider');
    expect(doc().journal).toEqual(journal);
    const issue = await b.store.getState().valider(id);
    expect(issue.type).toBe('enregistree');
    if (issue.type === 'enregistree') expect(lots(issue.numeroLot)).toBe(1);
  });

  it('« Vérifier dans la base » : identifiant du journal pris par un autre lot → à valider avec son message (07.2 D-03)', async () => {
    const { b, etat, id, doc } = await bancAvecPannes();
    etat.regle = surPointeur(false);
    await b.store.getState().valider(id);
    etat.regle = null;
    expect(doc().statut).toBe('enregistrement');
    const journal = doc().journal!;

    // Y est écrite hors du store, sans réservation : elle prend le numéro du journal de X.
    const depot = baseStore.getState().depot!;
    const base = await depot.charger();
    const y0 = await b.reception.creer({ source: 'manuelle', photo: null });
    const y: FicheReception = {
      ...y0,
      statut: 'a_valider',
      saisie: {
        textes: { ...SAISIE_OK, masseTriee: '400', remarques: 'Fiche Y' },
        origineNumero: 'propose',
        horsListe: [],
      },
    };
    await b.reception.ecrire(y);
    const issueY = await enregistrerFiche(y, {
      depot,
      reception: b.reception,
      base,
      horloge: () => MAINTENANT,
      numerosFile: [],
    });
    expect(issueY).toMatchObject({ type: 'enregistree', numeroLot: journal.numeroRetenu });

    expect(await b.store.getState().verifierDansLaBase(id)).toEqual({
      statut: 'a_valider',
      message: MESSAGE_NUMERO_PRIS,
    });
    expect(doc().statut).toBe('a_valider');
    const issue = await b.store.getState().valider(id);
    expect(issue.type).toBe('enregistree');
    if (issue.type === 'enregistree') expect(issue.numeroLot).not.toBe(journal.numeroRetenu);
  });

  it('rejeter sur une fiche « enregistrement » : aucun changement, aucune écriture', async () => {
    const { b, etat, id, doc } = await bancAvecPannes();
    etat.regle = surPointeur(true);
    await b.store.getState().valider(id);
    etat.regle = null;
    const avant = b.claude.journal().length;
    await b.store.getState().rejeter(id);
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('enregistrement');
    expect(doc().statut).toBe('enregistrement');
    expect(b.claude.journal().length).toBe(avant);
  });

  it('vérification : relecture en échec, en repli, verrou pris', async () => {
    const { b, etat, id } = await bancAvecPannes();
    etat.regle = surPointeur(true);
    await b.store.getState().valider(id);

    etat.regle = (op, _n, c) =>
      op === 'db.get' && c === 'base/pointeur' ? { code: 'unavailable' } : null;
    expect(await b.store.getState().verifierDansLaBase(id)).toEqual({
      statut: 'incertaine',
      message: MESSAGES_DEPOT.injoignable,
    });
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('enregistrement');
    etat.regle = null;

    baseStore.setState({ ecritureEnCours: 'sortie' });
    expect(await b.store.getState().verifierDansLaBase(id)).toEqual({
      statut: 'incertaine',
      message: MESSAGE_ECRITURE_EN_COURS,
    });
    baseStore.setState({ ecritureEnCours: null });

    const depot = baseStore.getState().depot!;
    vi.spyOn(depot, 'charger').mockResolvedValue({
      ...(await depot.charger()),
      repli: true,
    });
    expect(await b.store.getState().verifierDansLaBase(id)).toEqual({
      statut: 'incertaine',
      message: MESSAGE_BASE_EN_REPLI,
    });
    vi.restoreAllMocks();
  });
});

describe('receptionStore : base à relire et repli (D-03, DATA-001)', () => {
  it('issue enregistree sans base : base du store inchangée et marquée à relire, relue à la validation suivante', async () => {
    const { b, etat, id } = await bancAvecPannes();
    const avant = baseStore.getState().etat;
    // Panne sur la relecture seulement, après l'écriture du pointeur.
    let ecrit = false;
    etat.regle = (op, _n, c) => {
      if (op === 'db.set' && c === 'base/pointeur') ecrit = true;
      return ecrit && op === 'db.get' && c === 'base/pointeur' ? { code: 'unavailable' } : null;
    };
    const issue = await b.store.getState().valider(id);
    expect(issue).toMatchObject({ type: 'enregistree', base: null });
    expect(baseStore.getState().baseARelire).toBe(true);
    expect(baseStore.getState().etat).toBe(avant);

    // Relecture encore impossible : refus sans upload.
    const id2 = await b.store.getState().creerFicheManuelle();
    const saisie = b.store.getState().fiches.find((f) => f.id === id2)!.saisie;
    b.store.getState().modifierSaisie(id2, { ...saisie, textes: { ...SAISIE_OK } });
    const envois = b.claude.journal().filter((l) => l.startsWith('assets.upload')).length;
    const refus = await b.store.getState().valider(id2);
    expect(refus).toMatchObject({ type: 'refusee', code: 'injoignable' });
    expect(b.claude.journal().filter((l) => l.startsWith('assets.upload')).length).toBe(envois);

    // Relecture revenue : la validation passe sur la base à jour.
    etat.regle = null;
    const suite = await b.store.getState().valider(id2);
    expect(suite.type).toBe('enregistree');
    expect(baseStore.getState().baseARelire).toBe(false);
  });

  it('relecture en repli avant validation : refus base_en_repli sans upload', async () => {
    const { b, id } = await bancAvecPannes();
    baseStore.getState().marquerARelire();
    const depot = baseStore.getState().depot!;
    vi.spyOn(depot, 'charger').mockResolvedValue({
      ...(await depot.charger()),
      repli: true,
    });
    const envois = b.claude.journal().filter((l) => l.startsWith('assets.upload')).length;
    const issue = await b.store.getState().valider(id);
    expect(issue).toMatchObject({ type: 'refusee', code: 'base_en_repli' });
    expect(b.claude.journal().filter((l) => l.startsWith('assets.upload')).length).toBe(envois);
    vi.restoreAllMocks();
  });

  it('base du store en repli : valider refusé, aucun upload', async () => {
    const { b, id } = await bancAvecPannes();
    const etat = baseStore.getState().etat;
    if (etat.statut !== 'pret') throw new Error('base attendue prête');
    baseStore.setState({ etat: { ...etat, base: { ...etat.base, repli: true } } });
    const envois = b.claude.journal().filter((l) => l.startsWith('assets.upload')).length;
    const issue = await b.store.getState().valider(id);
    expect(issue).toMatchObject({
      type: 'refusee',
      code: 'capacite_absente',
      message: MESSAGE_BASE_EN_REPLI,
    });
    expect(b.claude.journal().filter((l) => l.startsWith('assets.upload')).length).toBe(envois);
  });
});

describe('receptionStore : fiche verrouillée pendant l’enregistrement (D-04, FIAB-009)', () => {
  /** Lance valider avec un depot.enregistrer différé ; rend la libération et la promesse de valider. */
  async function validerLent() {
    const banc = await bancAvecPannes();
    const depot = baseStore.getState().depot!;
    const original = depot.enregistrer;
    let liberer: () => void = () => undefined;
    const porte = new Promise<void>((r) => {
      liberer = r;
    });
    const espion = vi.spyOn(depot, 'enregistrer').mockImplementation(async (...args) => {
      await porte;
      return original(...args);
    });
    const promesse = banc.b.store.getState().valider(banc.id);
    await vi.waitFor(() => expect(banc.doc().statut).toBe('enregistrement'));
    // L'écriture du classeur (JSZip asynchrone) est terminée avant de figer les minuteurs.
    await vi.waitFor(() => expect(espion).toHaveBeenCalled(), { timeout: 60_000 });
    return { ...banc, liberer, promesse };
  }

  it('modifierSaisie pendant un enregistrement lent : mémoire, document et journal intacts, minuteur muet', async () => {
    const { b, id, doc, liberer, promesse } = await validerLent();
    const journal = doc().journal;
    const avant = b.store.getState().fiches.find((f) => f.id === id)!;
    vi.useFakeTimers();
    b.store.getState().modifierSaisie(id, { ...avant.saisie, textes: { espece: 'AUTRE' } });
    expect(b.store.getState().fiches.find((f) => f.id === id)?.saisie).toEqual(avant.saisie);
    await vi.advanceTimersByTimeAsync(PAUSE_ECRITURE_MS + 200);
    vi.useRealTimers();
    expect(doc().statut).toBe('enregistrement');
    expect(doc().journal).toEqual(journal);
    liberer();
    const issue = await promesse;
    expect(issue.type).toBe('enregistree');
    vi.restoreAllMocks();
  }, 120_000);

  it('rejeter pendant un enregistrement lent : mémoire et document inchangés', async () => {
    const { b, id, doc, liberer, promesse } = await validerLent();
    const journal = doc().journal;
    const avant = b.store.getState().fiches.find((f) => f.id === id);
    await b.store.getState().rejeter(id);
    expect(b.store.getState().fiches.find((f) => f.id === id)).toEqual(avant);
    expect(doc().statut).toBe('enregistrement');
    expect(doc().journal).toEqual(journal);
    liberer();
    expect((await promesse).type).toBe('enregistree');
    vi.restoreAllMocks();
  });

  it('un minuteur en attente qui expire pendant l’enregistrement n’écrit pas', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    const saisie = b.store.getState().fiches[0]!.saisie;
    vi.useFakeTimers();
    const ecrire = vi.spyOn(b.reception, 'ecrire');
    b.store.getState().modifierSaisie(id, { ...saisie, textes: { espece: 'GTA' } });
    b.store.setState({ enregistrementEnCours: id });
    await vi.advanceTimersByTimeAsync(PAUSE_ECRITURE_MS + 100);
    expect(ecrire).not.toHaveBeenCalled();
    b.store.setState({ enregistrementEnCours: null });
  });

  it('l’écriture interne qui reçoit fiche_en_enregistrement laisse la fiche telle quelle, sans exception', async () => {
    const { b, etat, id, doc } = await bancAvecPannes();
    etat.regle = surPointeur(false);
    await b.store.getState().valider(id);
    etat.regle = null;
    expect(doc().statut).toBe('enregistrement');
    const avant = b.store.getState().fiches.find((f) => f.id === id);
    await expect(b.store.getState().sauverMaintenant(id)).resolves.toBeUndefined();
    expect(b.store.getState().fiches.find((f) => f.id === id)).toEqual(avant);
    expect(doc().statut).toBe('enregistrement');
  });

  it('issue_inconnue : fiche « enregistrement » et base à relire', async () => {
    const { b, id, doc } = await bancAvecPannes();
    const depot = baseStore.getState().depot!;
    vi.spyOn(depot, 'enregistrer').mockRejectedValue(new ErreurDepot('issue_inconnue'));
    const issue = await b.store.getState().valider(id);
    expect(issue).toMatchObject({ type: 'refusee', code: 'injoignable' });
    expect(doc().statut).toBe('enregistrement');
    expect(baseStore.getState().baseARelire).toBe(true);
    vi.restoreAllMocks();
  });

  it('pointeur lu depuis le cache au démarrage : la fiche « enregistrement » n’est pas remise à valider', async () => {
    let cache = false;
    const { b, etat, id, doc } = await bancAvecPannes({
      fromCache: (c) => cache && c === 'base/pointeur',
    });
    etat.regle = surPointeur(false);
    await b.store.getState().valider(id);
    etat.regle = null;
    expect(doc().statut).toBe('enregistrement');
    cache = true;
    const depot = baseStore.getState().depot!;
    const db = baseStore.getState().db!;
    await baseStore.getState().demarrer(depot, db);
    expect(baseStore.getState().baseARelire).toBe(true);
    await b.demarrer();
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('enregistrement');
    expect(doc().statut).toBe('enregistrement');
  });

  it('nouveau clic sur une fiche à journal dont le lot est en base : enregistrée sans upload', async () => {
    const { b, id, uploads, doc } = await bancAvecPannes();
    const premiere = await b.store.getState().valider(id);
    expect(premiere.type).toBe('enregistree');
    const fiche = b.store.getState().fiches.find((f) => f.id === id)!;
    expect(fiche.journal).not.toBeNull();
    const rejouee: FicheReception = { ...fiche, statut: 'a_valider', resultat: null };
    b.store.setState({ fiches: [rejouee] });
    await baseStore
      .getState()
      .db!.doc(`reception/${id}`)
      .set(rejouee as unknown as Record<string, unknown>);
    const envois = uploads();
    const seq = (baseStore.getState().etat as { base: { seq: number } }).base.seq;
    const issue = await b.store.getState().valider(id);
    expect(issue.type).toBe('enregistree');
    expect(uploads()).toBe(envois);
    expect(doc().statut).toBe('enregistree');
    expect((baseStore.getState().etat as { base: { seq: number } }).base.seq).toBe(seq);
  });
});

describe('receptionStore : fiche enregistrée ailleurs (04.3 DS-01)', () => {
  /** « L'autre appareil » écrit directement le document « enregistree » de la fiche. */
  async function enregistreeAilleurs() {
    const banc = await bancAvecPannes();
    const { b, id } = banc;
    const courante = b.store.getState().fiches.find((f) => f.id === id)!;
    const ailleurs: FicheReception = {
      ...courante,
      statut: 'enregistree',
      journal: {
        numeroRetenu: '261504',
        especeEcrite: 'Genre-test alpha',
        dateReceptionSerie: 46000,
        seqAvant: 1,
        debuteLe: '2026-12-07T08:59:00.000Z',
      },
      resultat: {
        numeroLot: '261504',
        ligne: 3,
        seqBase: 2,
        enregistreLe: '2026-12-07T08:59:30.000Z',
        photoAttachee: false,
      },
    };
    await baseStore
      .getState()
      .db!.doc(`reception/${id}`)
      .set(ailleurs as unknown as Record<string, unknown>);
    baseStore.setState({ baseARelire: false });
    return banc;
  }

  it('correction de champ puis expiration du minuteur : sans exception, fiche relue, base à relire', async () => {
    const { b, id } = await enregistreeAilleurs();
    const fiche = b.store.getState().fiches.find((f) => f.id === id)!;
    vi.useFakeTimers();
    b.store.getState().modifierSaisie(id, {
      ...fiche.saisie,
      textes: { ...fiche.saisie.textes, remarques: 'corrigée' },
    });
    await vi.advanceTimersByTimeAsync(PAUSE_ECRITURE_MS + 200);
    vi.useRealTimers();
    await vi.waitFor(() => expect(baseStore.getState().baseARelire).toBe(true));
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('enregistree');
    expect(b.store.getState().nonSauvegardees.has(id)).toBe(false);
  });

  it('Valider directement : deja_traitee, base à relire, aucun lot ni upload', async () => {
    const { b, id, uploads, lots } = await enregistreeAilleurs();
    const envois = uploads();
    const avant = lots('261504');
    const issue = await b.store.getState().valider(id);
    expect(issue).toMatchObject({
      type: 'refusee',
      code: 'deja_traitee',
      message: MESSAGE_DEJA_TRAITEE,
    });
    if (issue.type !== 'refusee') throw new Error('refus attendu');
    expect(issue.fiche.statut).toBe('enregistree');
    expect(baseStore.getState().baseARelire).toBe(true);
    expect(lots('261504')).toBe(avant);
    expect(uploads()).toBe(envois);
  });

  it('sauverMaintenant sur un document enregistrée : résout sans exception', async () => {
    const { b, id } = await enregistreeAilleurs();
    await expect(b.store.getState().sauverMaintenant(id)).resolves.toBeUndefined();
  });
});

describe('receptionStore : réexamen après un retour de version (04.5 C2)', () => {
  const versionCourante = (): VersionBase => {
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base attendue prête');
    return e.base.version;
  };
  const pause = () => new Promise((r) => setTimeout(r, 30));

  /** F0 enregistrée en version v1, puis F1 en version v2. */
  async function bancDeuxLots() {
    const b = await creerBanc();
    await b.demarrer();
    const enregistrer = async (): Promise<string> => {
      const id = await b.store.getState().creerFicheManuelle();
      const saisie = b.store.getState().fiches.find((f) => f.id === id)!.saisie;
      b.store.getState().modifierSaisie(id, { ...saisie, textes: { ...SAISIE_OK } });
      const issue = await b.store.getState().valider(id);
      if (issue.type !== 'enregistree') throw new Error('enregistrement attendu');
      return id;
    };
    const f0 = await enregistrer();
    const v1 = versionCourante();
    const f1 = await enregistrer();
    const fiche = (id: string, store = b.store) => store.getState().fiches.find((f) => f.id === id);
    const doc = (id: string) => b.claude.inspecter().docs[`reception/${id}`] as FicheReception;
    const depot = baseStore.getState().depot!;
    return { b, f0, f1, v1, fiche, doc, depot };
  }

  it('retour à une version : la fiche enregistrée après repasse à valider, l’antérieure reste', async () => {
    const { b, f0, f1, v1, fiche, doc, depot } = await bancDeuxLots();
    const lotsV1 = (await depot.lireVersion(v1)).classeurV2!.lots;
    expect(b.store.getState().compterARevalider(lotsV1)).toBe(1);
    const r = await baseStore.getState().revenirAVersion(v1);
    expect(r.ok).toBe(true);
    await vi.waitFor(() => expect(fiche(f1)?.statut).toBe('a_valider'));
    expect(fiche(f1)).toMatchObject({
      erreurLecture: CODE_LOT_ABSENT_APRES_RETOUR,
      resultat: null,
    });
    expect(doc(f1).statut).toBe('a_valider');
    expect(fiche(f0)?.statut).toBe('enregistree');
    expect(doc(f0).statut).toBe('enregistree');
    await vi.waitFor(() => expect(baseStore.getState().ecritureEnCours).toBeNull());
    expect(b.store.getState().compterARevalider(lotsV1)).toBe(0);
  });

  it('compterARevalider : une seule règle, sans tolérance des colonnes non écrites (07.4 D-01)', async () => {
    const { b, f1, fiche } = await bancDeuxLots();
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base attendue prête');
    const lots = e.base.classeurV2!.lots;
    const idF1 = fiche(f1)!.journal!.identifiant!;
    const avec = (champs: Partial<(typeof lots)[number]>) =>
      lots.map((l) => (l.identifiant === idF1 ? { ...l, ...champs } : l));
    const compte = (l: typeof lots) => b.store.getState().compterARevalider(l);
    expect(compte(lots)).toBe(0);
    expect(compte(avec({ remarques: 'Fiche Y' }))).toBe(1);
    // N1 (DS2-10) : le lot porte toutes les valeurs de F1 et une colonne de saisie non complétable de plus.
    expect(compte(avec({ lieuStockage: 'Armoire Test' }))).toBe(1);
    expect(compte(avec({ dateTri: 46400, cloture: 'Introuvable', dateCloture: 46401 }))).toBe(0);
  });

  it('retour sans base relue : rien ne change, puis la relecture déclenche le réexamen', async () => {
    const { f1, v1, fiche, doc, depot } = await bancDeuxLots();
    const reel = depot.revenirA.bind(depot);
    const espion = vi
      .spyOn(depot, 'revenirA')
      .mockImplementation(async (v, o) => ({ ...(await reel(v, o)), base: null }));
    const r = await baseStore.getState().revenirAVersion(v1);
    expect(r.ok).toBe(true);
    expect(baseStore.getState().baseARelire).toBe(true);
    await pause();
    expect(fiche(f1)?.statut).toBe('enregistree');
    expect(doc(f1).statut).toBe('enregistree');
    espion.mockRestore();
    expect(await baseStore.getState().relire()).toBe('ok');
    await vi.waitFor(() => expect(fiche(f1)?.statut).toBe('a_valider'));
    expect(doc(f1).statut).toBe('a_valider');
  });

  it.each(['echec', 'repli', 'non confirmée'] as const)(
    'relecture du réexamen %s : aucun changement, aucune écriture, en attente sans boucle',
    async (mode) => {
      const { b, f1, v1, fiche, doc, depot } = await bancDeuxLots();
      const reelle = await depot.charger();
      const charger = vi
        .spyOn(depot, 'charger')
        .mockImplementation(async (): Promise<BaseChargee> => {
          if (mode === 'echec') throw new Error('panne');
          return mode === 'repli' ? { ...reelle, repli: true } : { ...reelle, confirmee: false };
        });
      const ecrire = vi.spyOn(b.reception, 'ecrire');
      await baseStore.getState().revenirAVersion(v1);
      await vi.waitFor(() => expect(charger).toHaveBeenCalledTimes(1));
      await vi.waitFor(() => expect(baseStore.getState().ecritureEnCours).toBeNull());
      // D'autres changements du baseStore ne relancent pas le réexamen.
      baseStore.setState({ ecritureEnCours: 'sortie' });
      baseStore.getState().libererEcriture('sortie');
      await pause();
      expect(charger).toHaveBeenCalledTimes(1);
      expect(ecrire).not.toHaveBeenCalled();
      expect(fiche(f1)?.statut).toBe('enregistree');
      expect(doc(f1).statut).toBe('enregistree');
      // Toujours en attente : une relecture réussie le relance.
      charger.mockRestore();
      expect(await baseStore.getState().relire()).toBe('ok');
      await vi.waitFor(() => expect(fiche(f1)?.statut).toBe('a_valider'));
    },
  );

  it('base du store périmée, lot présent dans la base relue : la fiche reste enregistrée (04.5 W1)', async () => {
    const { b, f0, fiche, doc, depot } = await bancDeuxLots();
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base attendue prête');
    const numero = fiche(f0)!.journal!.numeroRetenu;
    const lotsSansF0 = e.base.classeurV2!.lots.filter((l) => l.numeroLot !== numero);
    expect(lotEnregistreAbsent(fiche(f0)!, lotsSansF0)).toBe(true);
    const ecrire = vi.spyOn(b.reception, 'ecrire');
    const charger = vi.spyOn(depot, 'charger');
    baseStore.setState({ ecritureEnCours: 'sortie' });
    baseStore.setState({
      versionsRemplacees: baseStore.getState().versionsRemplacees + 1,
      etat: {
        ...e,
        base: { ...e.base, classeurV2: { ...e.base.classeurV2!, lots: lotsSansF0 } },
      },
    });
    baseStore.getState().libererEcriture('sortie');
    await vi.waitFor(() => expect(charger).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(baseStore.getState().ecritureEnCours).toBeNull());
    expect(fiche(f0)?.statut).toBe('enregistree');
    expect(doc(f0).statut).toBe('enregistree');
    expect(ecrire.mock.calls.filter(([f]) => f.statut === 'a_valider')).toHaveLength(0);
  });

  it('réexamen dont l’écriture échoue : fiche inchangée, pas de boucle, retenté après une relecture', async () => {
    const { b, f1, v1, fiche } = await bancDeuxLots();
    const ecrire = vi.spyOn(b.reception, 'ecrire').mockRejectedValue(new Error('panne'));
    await baseStore.getState().revenirAVersion(v1);
    await vi.waitFor(() => expect(ecrire).toHaveBeenCalled());
    await vi.waitFor(() => expect(baseStore.getState().ecritureEnCours).toBeNull());
    const appels = ecrire.mock.calls.length;
    expect(fiche(f1)?.statut).toBe('enregistree');
    baseStore.setState({ ecritureEnCours: 'sortie' });
    baseStore.getState().libererEcriture('sortie');
    await pause();
    expect(ecrire.mock.calls.length).toBe(appels);
    ecrire.mockRestore();
    expect(await baseStore.getState().relire()).toBe('ok');
    await vi.waitFor(() => expect(fiche(f1)?.statut).toBe('a_valider'));
  });

  it('store créé après un remplacement déjà compté : pas de réexamen parasite', async () => {
    const { b, f1, v1, fiche, depot } = await bancDeuxLots();
    b.store.setState({ statut: 'inactif' });
    await baseStore.getState().revenirAVersion(v1);
    const charger = vi.spyOn(depot, 'charger');
    const autre = creerReceptionStore();
    vivants.push(autre);
    await autre.getState().demarrer({
      plateforme: b.plateforme,
      reception: b.reception,
      moteur: b.moteur,
      horloge: () => MAINTENANT,
    });
    await pause();
    expect(charger).not.toHaveBeenCalled();
    expect(fiche(f1, autre)?.statut).toBe('enregistree');
  });

  it('remplacement survenu pendant que le store était inactif : réexamen à la fin de demarrer', async () => {
    const { b, f1, v1, fiche } = await bancDeuxLots();
    b.store.setState({ statut: 'inactif' });
    const autre = creerReceptionStore();
    vivants.push(autre);
    await baseStore.getState().revenirAVersion(v1);
    await autre.getState().demarrer({
      plateforme: b.plateforme,
      reception: b.reception,
      moteur: b.moteur,
      horloge: () => MAINTENANT,
    });
    await vi.waitFor(() => expect(fiche(f1, autre)?.statut).toBe('a_valider'));
  });

  it('verrou : le réexamen relit sous « reception » et attend un verrou occupé', async () => {
    const { f1, v1, fiche, depot } = await bancDeuxLots();
    const reel = depot.charger.bind(depot);
    const verrous: (string | null)[] = [];
    vi.spyOn(depot, 'charger').mockImplementation(async () => {
      verrous.push(baseStore.getState().ecritureEnCours);
      return reel();
    });
    const e = baseStore.getState().etat;
    if (e.statut !== 'pret') throw new Error('base attendue prête');
    baseStore.setState({ ecritureEnCours: 'sortie' });
    await depot.revenirA(v1, { seqAttendu: e.base.seqPointeur });
    baseStore.setState({ versionsRemplacees: baseStore.getState().versionsRemplacees + 1 });
    await pause();
    expect(verrous).toEqual([]);
    expect(fiche(f1)?.statut).toBe('enregistree');
    baseStore.getState().libererEcriture('sortie');
    await vi.waitFor(() => expect(fiche(f1)?.statut).toBe('a_valider'));
    expect(verrous).toEqual(['reception']);
    expect(baseStore.getState().ecritureEnCours).toBeNull();
  });
});

describe('receptionStore : numéros réservés par le journal (07.2 D-01)', () => {
  it('X échoue (échec certain), Y de la même espèce reçoit N+1, X revalidée prend un autre numéro', async () => {
    const etat: { regle: Regle | null } = { regle: null };
    const b = await creerBanc({ pannes: { sur: (op, n, c) => etat.regle?.(op, n, c) ?? null } });
    await b.demarrer();
    const creer = async (remarques: string, masseTriee: string) => {
      const id = await b.store.getState().creerFicheManuelle();
      const saisie = b.store.getState().fiches.find((f) => f.id === id)!.saisie;
      b.store
        .getState()
        .modifierSaisie(id, { ...saisie, textes: { ...SAISIE_OK, remarques, masseTriee } });
      return id;
    };
    const ficheDe = (id: string) => b.store.getState().fiches.find((f) => f.id === id)!;
    const lotsDe = (numero: string) => {
      const e = baseStore.getState().etat;
      if (e.statut !== 'pret') throw new Error('base attendue prête');
      return (e.base.classeurV2?.lots ?? []).filter((l) => l.numeroLot === numero).length;
    };

    const idX = await creer('Fiche X', '900');
    etat.regle = (op, _n, c) =>
      op === 'db.acquire' && c === 'base/verrou' ? { code: 'unavailable' } : null;
    const echec = await b.store.getState().valider(idX);
    etat.regle = null;
    expect(echec).toMatchObject({ type: 'refusee', code: 'injoignable' });
    expect(ficheDe(idX).statut).toBe('a_valider');
    const n = ficheDe(idX).journal!.numeroRetenu;

    const idY = await creer('Fiche Y', '400');
    const suivant = String(Number(n) + 1);
    expect(b.store.getState().controler(idY)?.numeroLot).toBe(suivant);
    const issueY = await b.store.getState().valider(idY);
    expect(issueY).toMatchObject({ type: 'enregistree', numeroLot: suivant });

    const issueX = await b.store.getState().valider(idX);
    expect(issueX.type).toBe('enregistree');
    if (issueX.type !== 'enregistree') return;
    expect(issueX.numeroLot).not.toBe(suivant);
    expect(lotsDe(suivant)).toBe(1);
    expect(lotsDe(issueX.numeroLot)).toBe(1);
  });
});
