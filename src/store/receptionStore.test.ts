import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CHEMIN_MINI } from '../../tests/fixtures/chemins';
import { creerDepot } from '../base/depot';
import { MESSAGE_BASE_EN_REPLI } from '../base/erreurs';
import { creerDepotReception, type DepotReception } from '../base/reception';
import type { AnnexeLue } from '../base/types';
import { creerFauxMoteur } from '../domaine/image/fauxMoteur';
import {
  creerClaudeFactice,
  type ClaudeFactice,
  type OptionsFactice,
} from '../plateforme/factice/creerClaudeFactice';
import type { EtatCapacite, NomCapacite, Plateforme } from '../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import { creerReceptionStore, PLAFOND_LECTURE_PAR_CLIC } from './receptionStore';

const MAINTENANT = new Date('2026-12-07T09:00:00Z');
const LUE = {
  fiche_lisible: true,
  champs: {
    espece: { brut: 'Acacia spirorbis', valeur: 'Acacia spirorbis', confiance: 'sur' },
    masse_brute: { brut: '1,25', valeur: '1.25', confiance: 'a_verifier' },
  },
};
const SAISIE_OK = {
  espece: 'ASP',
  dateReception: '03/12/26',
  commune: '',
  site: '',
  client: 'Client A',
  collecteur: 'Équipe 1',
  masseBrute: '1,25',
  masseBruteUnite: 'kg',
  masseTriee: '900',
  masseTrieeUnite: 'g',
  remarques: 'Fiche fictive',
} as const;

let mini: Uint8Array;
beforeAll(() => {
  mini = new Uint8Array(readFileSync(CHEMIN_MINI));
});
afterEach(() => {
  vi.useRealTimers();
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
    expect(s.fiches[0]?.journal).toBeNull();
    expect(b.claude.appelsSample()).toHaveLength(0);
  });

  it('retrouve les fiches et leurs indices au redémarrage', async () => {
    const b = await creerBanc({ reponsesSample: () => LUE });
    await b.demarrer();
    await b.store.getState().ajouterPhotos([jpeg('a.jpg')]);
    await b.store.getState().lireFichesRestantes();
    const autre = creerReceptionStore();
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
    expect(f?.saisie.textes.espece).toBe('Acacia spirorbis');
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

  it('modifierSaisie : mémoire immédiate, un seul set db après 600 ms de calme', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const id = await b.store.getState().creerFicheManuelle();
    vi.useFakeTimers();
    const ecrire = vi.spyOn(b.reception, 'ecrire');
    const base = b.store.getState().fiches[0]!.saisie;
    for (const espece of ['A', 'AS', 'ASP']) {
      b.store.getState().modifierSaisie(id, { ...base, textes: { espece } });
    }
    expect(b.store.getState().fiches[0]?.saisie.textes.espece).toBe('ASP');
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
    b.store.getState().modifierSaisie(id, { ...base, textes: { espece: 'ASP' } });
    await b.store.getState().sauverMaintenant(id);
    expect(b.store.getState().nonSauvegardees.has(id)).toBe(true);
    expect(b.store.getState().fiches[0]?.saisie.textes.espece).toBe('ASP');
  });

  it('valider : ligne écrite dans TabStock, base remplacée, fiche « enregistrée »', async () => {
    const b = await creerBanc();
    await b.demarrer();
    const avant = (baseStore.getState().etat as { base: { classeur: { lots: unknown[] } } }).base
      .classeur.lots.length;
    const id = await b.store.getState().creerFicheManuelle();
    const base = b.store.getState().fiches[0]!.saisie;
    b.store.getState().modifierSaisie(id, { ...base, textes: { ...SAISIE_OK } });
    const issue = await b.store.getState().valider(id);
    expect(issue.type).toBe('enregistree');
    const apres = (baseStore.getState().etat as { base: { classeur: { lots: unknown[] } } }).base
      .classeur.lots.length;
    expect(apres).toBe(avant + 1);
    expect(b.store.getState().fiches.find((f) => f.id === id)?.statut).toBe('enregistree');
    expect(b.store.getState().enregistrementEnCours).toBeNull();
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
