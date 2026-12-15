import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { miniV2AvecLot, miniV2Signee } from '../../tests/fixtures/baseV2';
import type { ValeurCellule } from '../domaine/modele/types';
import { ErreurEcriture, type CodeErreurEcriture } from '../domaine/xlsx/cellules';
import { ligneRelueConforme } from '../domaine/xlsx/ecritureRetrouvee';
import { lireClasseurV2 } from '../domaine/xlsx/lectureV2';
import {
  creerClaudeFactice,
  type ClaudeFactice,
  type OperationFactice,
  type PanneFactice,
} from '../plateforme/factice/creerClaudeFactice';
import { serieDuJourLocal } from '../domaine/dates/serie';
import { creerDepot } from './depot';
import { MESSAGE_BASE_EN_REPLI } from './erreurs';
import {
  CODE_LOT_ABSENT_APRES_RETOUR,
  enregistrerFiche,
  journalEnCollision,
  lotEnregistreAbsent,
  MESSAGE_LIGNES_EPUISEES,
  MESSAGE_TESTS_EPUISES,
  MESSAGE_LOT_ABSENT_APRES_RETOUR,
  reexaminerFiches,
  reprendreFiches,
  MESSAGE_A_VERIFIER,
  MESSAGE_INTERROMPU,
  MESSAGE_NON_ENREGISTREE,
  MESSAGE_DEJA_TRAITEE,
  type IssueEnregistrement,
} from './enregistrerFiche';
import { enregistrerGeste, type DemandeGeste } from './enregistrerGeste';
import { creerDepotReception, type DepotReception, type FicheReception } from './reception';
import type { AnnexeLue, BaseChargee, Depot } from './types';

// ajouterLignes réel, sauf si un test force une erreur d'écriture typée.
const forcage = vi.hoisted(() => ({ erreur: null as { code: string; message: string } | null }));
vi.mock('../domaine/xlsx/ajouterLignes', async (original) => {
  const reel = await original<typeof import('../domaine/xlsx/ajouterLignes')>();
  const { ErreurEcriture: Erreur } = await import('../domaine/xlsx/cellules');
  return {
    ...reel,
    ajouterLignes: async (...args: Parameters<typeof reel.ajouterLignes>) => {
      if (forcage.erreur !== null) {
        throw new Erreur(forcage.erreur.code as CodeErreurEcriture, forcage.erreur.message);
      }
      return reel.ajouterLignes(...args);
    },
  };
});

const MAINTENANT = new Date('2026-12-07T09:00:00Z');

type Regle = (op: OperationFactice, n: number, chemin?: string) => PanneFactice | null;

interface Banc {
  claude: ClaudeFactice;
  depot: Depot;
  reception: DepotReception;
  base: BaseChargee;
  horloge: { t: Date };
  etat: { regle: Regle | null; temps: number };
  depotAutreOnglet(): Promise<Depot>;
}

let mini: Uint8Array;
// Base v2 signée avec un lot de numéro 265301 (pour le refus d'un numéro déjà pris).
beforeAll(async () => {
  mini = await miniV2Signee(await miniV2AvecLot(1));
});
beforeEach(() => {
  forcage.erreur = null;
});

async function creerBanc(): Promise<Banc> {
  const etat: Banc['etat'] = { regle: null, temps: Date.parse('2026-12-07T09:00:00Z') };
  const claude = creerClaudeFactice({
    maintenant: () => etat.temps,
    pannes: { sur: (op, n, chemin) => etat.regle?.(op, n, chemin) ?? null },
  });
  const db = (await claude.use('db'))!;
  const assets = (await claude.use('assets'))!;
  const horloge = { t: MAINTENANT };
  const absente = async (): Promise<AnnexeLue> => 'absente';
  const fabriquer = (idOnglet: string): Depot =>
    creerDepot({
      db,
      assets,
      lireAssetTexte: (id) => claude.lireTexte(id),
      lireAnnexe: absente,
      horloge: () => horloge.t,
      idOnglet,
      attendre: async () => undefined,
    });
  const depot = fabriquer('onglet-A');
  await depot.enregistrer(mini, { seqCharge: null, origine: 'amorcage' });
  const base = await depot.charger();
  const reception = creerDepotReception({ db, assets, horloge: () => horloge.t });
  return {
    claude,
    depot,
    reception,
    base,
    horloge,
    etat,
    depotAutreOnglet: async () => fabriquer('onglet-B'),
  };
}

const SAISIE_OK = {
  espece: 'GTA',
  dateReception: '03/12/26',
  commune: 'Commune Test 1',
  site: 'Site Test A',
  client: 'Client Test X',
  collecteur: 'Collecteur Test',
  nombreSacs: '3',
  lieuStockage: 'Armoire Test',
  masseBrute: '1,25',
  masseBruteUnite: 'kg',
  masseTriee: '900',
  masseTrieeUnite: 'g',
  remarques: 'Fiche fictive',
} as const;

async function fichePrete(
  b: Banc,
  textes: FicheReception['saisie']['textes'] = {},
  extra: Partial<FicheReception['saisie']> = {},
  avecPhoto = true,
): Promise<FicheReception> {
  let photo = null;
  if (avecPhoto) {
    const assets = (await b.claude.use('assets'))!;
    const dep = await assets.upload(new Blob(['x'], { type: 'image/jpeg' }), {
      type: 'image/jpeg',
    });
    photo = { assetId: dep.id, largeur: 1000, hauteur: 1400, octets: 1 };
  }
  const f = await b.reception.creer({ source: avecPhoto ? 'photo' : 'manuelle', photo });
  const prete: FicheReception = {
    ...f,
    statut: 'a_valider',
    saisie: {
      textes: { ...SAISIE_OK, ...textes },
      origineNumero: 'propose',
      horsListe: [],
      ...extra,
    },
  };
  await b.reception.ecrire(prete);
  return prete;
}

const lancer = (b: Banc, f: FicheReception, numerosFile: readonly string[] = []) =>
  enregistrerFiche(f, {
    depot: b.depot,
    reception: b.reception,
    base: b.base,
    horloge: () => b.horloge.t,
    numerosFile,
  });

const docDe = (b: Banc, id: string) =>
  b.claude.inspecter().docs[`reception/${id}`] as FicheReception;

type Enregistree = Omit<Extract<IssueEnregistrement, { type: 'enregistree' }>, 'base'> & {
  base: BaseChargee;
};

/** Enregistrement réussi ET base relue (base non nulle). */
function attendue(i: IssueEnregistrement): Enregistree {
  if (i.type !== 'enregistree') throw new Error('refus inattendu : ' + i.message);
  if (i.base === null) throw new Error('base non relue');
  return { ...i, base: i.base };
}

function refusee(i: IssueEnregistrement): Extract<IssueEnregistrement, { type: 'refusee' }> {
  if (i.type !== 'refusee') throw new Error('enregistrement inattendu');
  return i;
}

async function nbLignesNumero(b: Banc, numero: string): Promise<number> {
  const courante = await b.depot.charger();
  return (courante.classeurV2?.lots ?? []).filter((l) => l.numeroLot === numero).length;
}

describe('enregistrerFiche : séquence nominale', () => {
  it('journal, ligne, base, rechargement, photo, statut final, dans cet ordre', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const avant = b.claude.journal().length;
    const issue = attendue(await lancer(b, f));
    const appels = b.claude.journal().slice(avant);
    const place = (motif: string, depuis = 0) => {
      const i = appels.findIndex((l, k) => k >= depuis && l === motif);
      expect(i, motif).toBeGreaterThanOrEqual(0);
      return i;
    };
    const journal = place(`db.set reception/${f.id}`);
    const upload = place('assets.upload');
    const pointeur = place('db.set base/pointeur', upload);
    const rechargement = place('db.get base/pointeur', pointeur);
    const identifiant = docDe(b, f.id).journal!.identifiant!;
    const photo = place(`db.set photos/${identifiant}`, rechargement);
    const final = place(`db.set reception/${f.id}`, photo);
    expect(journal).toBeLessThan(upload);
    expect(final).toBeGreaterThan(photo);

    expect(issue.base.seq).toBe(b.base.seq + 1);
    expect(issue.photoAttachee).toBe(true);
    const doc = docDe(b, f.id);
    expect(doc.statut).toBe('enregistree');
    expect(doc.resultat).toMatchObject({
      numeroLot: issue.numeroLot,
      ligne: issue.ligne,
      seqBase: b.base.seq + 1,
      photoAttachee: true,
    });
    expect(b.claude.inspecter().docs[`photos/${identifiant}`]).toMatchObject({
      assetId: f.photo!.assetId,
      ficheId: f.id,
    });
  });

  it('la ligne écrite est celle de la fiche, avec un numéro en texte', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const issue = attendue(await lancer(b, f));
    const lots = issue.base.classeurV2!.lots;
    const lot = lots.find((l) => l.numeroLot === issue.numeroLot)!;
    expect(typeof lot.numeroLot).toBe('string');
    expect(lot.identifiant).toBe(`GTA-${issue.numeroLot}`);
    expect(lot.espece).toBe('Genre-test alpha');
    expect(lot.commune).toBe('Commune Test 1');
    expect(lot.site).toBe('Site Test A');
    expect(lot.nombreSacs).toBe(3);
    expect(lot.lieuStockage).toBe('Armoire Test');
    expect(lot.masseBruteG).toBe(1250);
    expect(lot.masseTrieeG).toBe(900);
    expect(lot.client).toBe('Client Test X');
    expect(lot.ligne).toBe(issue.ligne);
    expect(lots.length).toBe(b.base.classeurV2!.lots.length + 1);
  });

  it('le journal consigne ce qui est écrit : numéro proposé, nom d’espèce, série de la date', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b, {}, {}, false);
    // Panne sur le tout premier appel de la base : le journal est déjà dans db.
    b.etat.regle = (op, _n, c) =>
      op === 'db.acquire' && c === 'base/verrou' ? { code: 'unavailable' } : null;
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('injoignable');
    const doc = docDe(b, f.id);
    // Échec certain (verrou jamais pris) : à valider, journal conservé (D-06).
    expect(doc.statut).toBe('a_valider');
    expect(doc.journal).toMatchObject({
      especeEcrite: 'Genre-test alpha',
      dateReceptionSerie: 46359,
      seqAvant: b.base.seq,
    });
    expect(doc.journal!.numeroRetenu).toMatch(/^[0-9]{6}$/);
    expect(doc.journal!.identifiant).toBe(`GTA-${doc.journal!.numeroRetenu}`);
    expect(doc.saisie.textes.numeroLot).toBeUndefined();
  });

  it('deux fiches de la même semaine reçoivent des rangs consécutifs', async () => {
    const b = await creerBanc();
    const a = await fichePrete(b, {}, {}, false);
    const ia = attendue(await lancer(b, a));
    b.base = ia.base;
    const c = await fichePrete(b, {}, {}, false);
    const ic = attendue(await lancer(b, c));
    expect(Number(ic.numeroLot)).toBe(Number(ia.numeroLot) + 1);
    expect(ic.base.classeurV2!.lots.length).toBe(b.base.classeurV2!.lots.length + 1);
  });

  it('numerosFile compte : une fiche en attente décale le rang proposé', async () => {
    const b = await creerBanc();
    const a = await fichePrete(b, {}, {}, false);
    const sans = attendue(await lancer(b, a));
    const b2 = await creerBanc();
    const c = await fichePrete(b2, {}, {}, false);
    const avec = attendue(await lancer(b2, c, [sans.numeroLot]));
    expect(Number(avec.numeroLot)).toBe(Number(sans.numeroLot) + 1);
  });
});

describe('enregistrerFiche : tests de la fiche (format 2)', () => {
  it('comptage et germination : deux lignes TabTests écrites avec le lot, en une écriture', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b, {
      grainesParGramme: '120',
      dateComptage: '04/12/26',
      tauxGermination: '85',
      dateGermination: '05/12/26',
    });
    const avantTests = b.base.classeurV2!.tests.length;
    const issue = attendue(await lancer(b, f));
    expect(issue.base.seq).toBe(b.base.seq + 1);
    const v2 = issue.base.classeurV2!;
    const identifiant = docDe(b, f.id).journal!.identifiant!;
    const tests = v2.tests.filter((t) => t.identifiant === identifiant);
    expect(v2.tests.length).toBe(avantTests + 2);
    expect(tests.map((t) => t.type).sort()).toEqual(['comptage', 'germination']);
    expect(tests.every((t) => t.source === 'fiche de réception')).toBe(true);
    expect(tests.find((t) => t.type === 'comptage')!.grainesParGramme).toBe(120);
    expect(tests.find((t) => t.type === 'germination')!.tauxGermination).toBeCloseTo(0.85);
  });

  it('fiche sans comptage ni germination : aucune ligne TabTests', async () => {
    const b = await creerBanc();
    const avantTests = b.base.classeurV2!.tests.length;
    const issue = attendue(await lancer(b, await fichePrete(b)));
    expect(issue.base.classeurV2!.tests.length).toBe(avantTests);
  });

  it('journal par identifiant : un lot déjà en base n’est pas réécrit', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b, { grainesParGramme: '120' });
    const ok = attendue(await lancer(b, f));
    // Le journal garde l'identifiant ; la fiche relancée est conclue sans nouvelle écriture.
    const relancee: FicheReception = { ...ok.fiche, statut: 'a_valider', resultat: null };
    const db = (await b.claude.use('db'))!;
    await db
      .doc(`reception/${f.id}`)
      .set({ ...ok.fiche, statut: 'enregistrement', resultat: null } as unknown as Record<
        string,
        unknown
      >);
    b.base = ok.base;
    const enregistrer = vi.spyOn(b.depot, 'enregistrer');
    const issue = attendue(await lancer(b, relancee));
    expect(enregistrer).not.toHaveBeenCalled();
    expect(issue.numeroLot).toBe(ok.numeroLot);
    expect(issue.fiche.journal?.identifiant).toBe(`GTA-${ok.numeroLot}`);
  });
});

describe('enregistrerFiche : refus', () => {
  it('numéro proposé devenu pris : numero_change, rien n’est écrit', async () => {
    const b = await creerBanc();
    const proposeAvant = '264901';
    const f = await fichePrete(b, { numeroLot: proposeAvant });
    const appels = b.claude.compterAppels();
    const issue = refusee(await lancer(b, f, [proposeAvant]));
    expect(issue.code).toBe('numero_change');
    expect(issue.numeroPropose).toBe('264902');
    expect(issue.fiche.saisie.textes.numeroLot).toBe('264902');
    expect(issue.message).toContain('264902');
    expect(b.claude.compterAppels()).toBe(appels);
    expect(docDe(b, f.id).statut).toBe('a_valider');
  });

  it('fiche non prête : controle, aucun appel, statut inchangé', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b, { dateReception: '' });
    const appels = b.claude.compterAppels();
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('controle');
    expect(b.claude.compterAppels()).toBe(appels);
    expect(docDe(b, f.id).statut).toBe('a_valider');
  });

  it('numéro saisi déjà en base : controle', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b, { numeroLot: '265301' }, { origineNumero: 'saisi' });
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('controle');
  });

  it('lignes préparées épuisées : message précis', async () => {
    const b = await creerBanc();
    b.base = {
      ...b.base,
      classeurV2: {
        ...b.base.classeurV2!,
        premiereLigneLibre: { ...b.base.classeurV2!.premiereLigneLibre, TabStock: null },
      },
    };
    const f = await fichePrete(b);
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('lignes_epuisees');
    expect(issue.message).toBe(
      "Toutes les lignes préparées du Stock sont remplies : demandez à Tanguy d'en ajouter.",
    );
  });

  it.each(['cellule_non_vide', 'colonne_formule', 'integrite', 'relecture'] as const)(
    'ErreurEcriture %s : refus du même code, fiche remise à valider',
    async (code) => {
      const b = await creerBanc();
      const f = await fichePrete(b);
      forcage.erreur = { code, message: `Message précis ${code}` };
      const issue = refusee(await lancer(b, f));
      expect(issue.code).toBe(code);
      expect(issue.message).toBe(`Message précis ${code}`);
      expect(issue.fiche.statut).toBe('a_valider');
      expect(docDe(b, f.id).statut).toBe('a_valider');
      expect(docDe(b, f.id).journal).not.toBeNull();
      expect((await b.depot.charger()).seq).toBe(b.base.seq);
    },
  );

  it('ErreurEcriture lignes_epuisees : refus lignes_epuisees', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    forcage.erreur = { code: 'lignes_epuisees', message: 'plein' };
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('lignes_epuisees');
    expect(issue.message).toBe(MESSAGE_LIGNES_EPUISEES);
  });

  it('ErreurEcriture lignes_epuisees sur TabTests : message des Tests', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b, { grainesParGramme: '120' });
    forcage.erreur = {
      code: 'lignes_epuisees',
      message: 'Les lignes du tableau TabTests sont épuisées.',
    };
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('lignes_epuisees');
    expect(issue.message).toBe(MESSAGE_TESTS_EPUISES);
  });

  it('TabTests sans ligne libre et un test à écrire : refus, rien n’est écrit ni téléversé', async () => {
    const b = await creerBanc();
    b.base = {
      ...b.base,
      classeurV2: {
        ...b.base.classeurV2!,
        premiereLigneLibre: { ...b.base.classeurV2!.premiereLigneLibre, TabTests: null },
      },
    };
    const f = await fichePrete(b, { grainesParGramme: '120', dateComptage: '04/12/26' });
    const avant = b.claude.compterAppels();
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('lignes_epuisees');
    expect(issue.message).toBe(
      "Toutes les lignes préparées des Tests sont remplies : demandez à Tanguy d'en ajouter.",
    );
    expect(b.claude.compterAppels()).toBe(avant);
    expect(docDe(b, f.id).statut).toBe('a_valider');
    expect((await b.depot.charger()).seq).toBe(b.base.seq);
  });

  it('TabTests sans ligne libre mais fiche sans test : le lot s’enregistre', async () => {
    const b = await creerBanc();
    b.base = {
      ...b.base,
      classeurV2: {
        ...b.base.classeurV2!,
        premiereLigneLibre: { ...b.base.classeurV2!.premiereLigneLibre, TabTests: null },
      },
    };
    const issue = attendue(await lancer(b, await fichePrete(b)));
    expect(issue.numeroLot).toMatch(/^[0-9]{6}$/);
  });

  it('base modifiée ailleurs : base_modifiee, fiche à valider, une seule ligne ajoutée au total', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    b.etat.temps += 10_000; // bail raccourci du premier enregistrement échu
    const autre = await b.depotAutreOnglet();
    const { ajouterLignes } = await import('../domaine/xlsx/ajouterLignes');
    const v2 = await ajouterLignes(b.base.octets, [
      {
        table: 'TabStock',
        valeurs: {
          Identifiant: { type: 'texte', valeur: 'GTB-269999' } satisfies ValeurCellule,
          'Numéro de lot': { type: 'texte', valeur: '269999' } satisfies ValeurCellule,
          Espèce: { type: 'texte', valeur: 'Genre-test beta' },
          'Date de réception': { type: 'date', serie: 46360 },
        },
      },
    ]);
    await autre.enregistrer(v2.bytes, { seqCharge: b.base.seq, origine: 'ecriture' });
    b.etat.temps += 10_000; // le bail raccourci de l'autre onglet est échu
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('base_modifiee');
    expect(docDe(b, f.id).statut).toBe('a_valider');
    expect((await b.depot.charger()).classeurV2!.lots.length).toBe(
      b.base.classeurV2!.lots.length + 1,
    );
  });

  it('autre onglet en cours d’enregistrement : verrou_occupe', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    b.etat.temps += 10_000;
    const db = (await b.claude.use('db'))!;
    await db.doc('base/verrou').acquire({ holder: 'onglet-B', ttlMs: 30_000 });
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('verrou_occupe');
    expect(issue.message).toBe('Un autre onglet enregistre : réessayez dans un instant.');
    expect(docDe(b, f.id).statut).toBe('a_valider');
  });

  it('écriture refusée par la plateforme : lecture_seule, fiche à valider', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    b.etat.regle = (op) => (op === 'assets.upload' ? { code: 'not_granted' } : null);
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('lecture_seule');
    expect(docDe(b, f.id).statut).toBe('a_valider');
  });

  it('journal impossible à écrire : rien n’est téléversé, injoignable', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    b.etat.regle = (op, _n, c) =>
      op === 'db.set' && c === `reception/${f.id}` ? { code: 'unavailable' } : null;
    const avant = b.claude.journal().length;
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('injoignable');
    expect(
      b.claude
        .journal()
        .slice(avant)
        .some((l) => l.startsWith('assets.upload')),
    ).toBe(false);
  });
});

describe('enregistrerFiche : pannes après effet', () => {
  it('panne au rattachement de la photo : enregistree sans photo, fiche laissée en enregistrement, rattrapée', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    b.etat.regle = (op, _n, c) =>
      op === 'db.set' && c?.startsWith('photos/') ? { code: 'unavailable' } : null;
    const issue = attendue(await lancer(b, f));
    expect(issue.photoAttachee).toBe(false);
    expect(docDe(b, f.id).statut).toBe('enregistrement');
    b.etat.regle = null;
    const { fiches } = await b.reception.lister();
    const base = await b.depot.charger();
    const [repris] = await reprendreFiches(
      fiches.filter((x) => x.id === f.id),
      base,
      b.reception,
    );
    expect(repris!.statut).toBe('enregistree');
    expect(repris!.resultat?.photoAttachee).toBe(true);
    const identifiant = docDe(b, f.id).journal!.identifiant!;
    expect(b.claude.inspecter().docs[`photos/${identifiant}`]).toBeDefined();
    expect(await nbLignesNumero(b, issue.numeroLot)).toBe(1);
  });

  it('panne sur le dernier ecrire : enregistree, document laissé en enregistrement, rattrapé', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    let sets = 0;
    b.etat.regle = (op, _n, c) => {
      if (op === 'db.set' && c === `reception/${f.id}`) {
        sets += 1;
        return sets === 2 ? { code: 'unavailable' } : null;
      }
      return null;
    };
    const issue = attendue(await lancer(b, f));
    expect(docDe(b, f.id).statut).toBe('enregistrement');
    b.etat.regle = null;
    const { fiches } = await b.reception.lister();
    const [repris] = await reprendreFiches(fiches, await b.depot.charger(), b.reception);
    expect(repris!.statut).toBe('enregistree');
    expect(repris!.resultat?.numeroLot).toBe(issue.numeroLot);
    expect(await nbLignesNumero(b, issue.numeroLot)).toBe(1);
  });
});

/** Coupe tout appel plateforme dès que le pointeur de la base a basculé. */
function coupureApresPointeur(b: Banc): void {
  let coupe = false;
  b.etat.regle = (op, _n, c) => {
    if (coupe) return { code: 'unavailable' };
    if (op === 'db.set' && c === 'base/pointeur') coupe = true;
    return null;
  };
}

describe('reprise au démarrage', () => {
  it('fermeture après upload, numéro proposé, reprise : une seule ligne', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    expect(f.saisie.origineNumero).toBe('propose');
    expect(f.saisie.textes.numeroLot).toBeUndefined();
    coupureApresPointeur(b);
    // Tout est coupé après le pointeur : lot écrit, relecture ratée (D-03), photo non rattachée.
    const issue = await lancer(b, f);
    expect(issue.type).toBe('enregistree');
    if (issue.type === 'enregistree') expect(issue.base).toBeNull();
    b.etat.regle = null;

    // Démarrage suivant : base rechargée, fiches relues.
    const base = await b.depot.charger();
    expect(base.classeurV2!.lots.length).toBe(b.base.classeurV2!.lots.length + 1);
    const { fiches } = await b.reception.lister();
    const enCours = fiches.find((x) => x.id === f.id)!;
    expect(enCours.statut).toBe('enregistrement');
    const retenu = enCours.journal!.numeroRetenu;

    const repris = await reprendreFiches(fiches, base, b.reception);
    const finale = repris.find((x) => x.id === f.id)!;
    expect(finale.statut).toBe('enregistree');
    expect(finale.resultat?.numeroLot).toBe(retenu);
    expect(finale.resultat?.photoAttachee).toBe(true);
    expect(base.classeurV2!.lots.filter((l) => l.numeroLot === retenu)).toHaveLength(1);
    expect(docDe(b, f.id).statut).toBe('enregistree');
    // Une seconde reprise ne change rien.
    const encore = await reprendreFiches(repris, base, b.reception);
    expect(encore.find((x) => x.id === f.id)!.statut).toBe('enregistree');
  });

  it('espèce saisie en code, reprise retrouvée', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b, { espece: 'GTA' });
    coupureApresPointeur(b);
    await lancer(b, f);
    b.etat.regle = null;
    const base = await b.depot.charger();
    const { fiches } = await b.reception.lister();
    const enCours = fiches.find((x) => x.id === f.id)!;
    // Le texte saisi (« GTA ») n'est pas la valeur écrite dans la colonne Espèce.
    expect(enCours.saisie.textes.espece).toBe('GTA');
    expect(enCours.journal!.especeEcrite).toBe('Genre-test alpha');
    const finale = (await reprendreFiches(fiches, base, b.reception)).find((x) => x.id === f.id)!;
    expect(finale.statut).toBe('enregistree');
    expect(
      base.classeurV2!.lots.filter((l) => l.numeroLot === finale.resultat!.numeroLot),
    ).toHaveLength(1);
  });

  it('la reprise ne lit jamais le texte saisi : journal ancien sur le code, lot absent, remise à valider', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b, { espece: 'GTA' });
    coupureApresPointeur(b);
    await lancer(b, f);
    b.etat.regle = null;
    const base = await b.depot.charger();
    const { fiches } = await b.reception.lister();
    const trafiquee = fiches.map((x) => {
      if (x.id !== f.id) return x;
      // Journal du cycle 1 (sans identifiant) dont l'espèce est le code saisi.
      const ancien: Record<string, unknown> = { ...x.journal! };
      delete ancien.identifiant;
      return { ...x, journal: { ...ancien, especeEcrite: 'GTA' } as typeof x.journal };
    });
    const [repris] = await reprendreFiches(trafiquee, base, b.reception);
    expect(repris!.statut).toBe('a_valider');
    expect(repris!.journal).not.toBeNull();
  });

  it('aucun lot correspondant : remise à valider, journal conservé, document mis à jour', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    b.etat.regle = (op, _n, c) =>
      op === 'db.acquire' && c === 'base/verrou' ? { code: 'unavailable' } : null;
    await lancer(b, f);
    b.etat.regle = null;
    const { fiches } = await b.reception.lister();
    const [repris] = await reprendreFiches(
      fiches.filter((x) => x.id === f.id),
      await b.depot.charger(),
      b.reception,
    );
    expect(repris!.statut).toBe('a_valider');
    expect(repris!.journal).not.toBeNull();
    expect(docDe(b, f.id).statut).toBe('a_valider');
    expect(docDe(b, f.id).journal).not.toBeNull();
  });

  it('fiche en enregistrement sans journal : remise à valider ; les autres statuts sont inchangés', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const sansJournal: FicheReception = { ...f, statut: 'enregistrement', journal: null };
    const rejetee: FicheReception = { ...f, id: 'autre', statut: 'rejetee' };
    const aLire: FicheReception = { ...f, id: 'a-lire', statut: 'a_lire' };
    const sortie = await reprendreFiches([sansJournal, rejetee, aLire], b.base, b.reception);
    expect(sortie.map((x) => x.statut)).toEqual(['a_valider', 'rejetee', 'a_lire']);
  });

  it('boucle : une panne à chaque appel de la séquence, avant et après effet', async () => {
    // Mesure : nombre d'appels plateforme de la séquence complète.
    const mesure = await creerBanc();
    const fm = await fichePrete(mesure);
    const debut = mesure.claude.compterAppels();
    attendue(await lancer(mesure, fm));
    const fin = mesure.claude.compterAppels();
    expect(fin - debut).toBeGreaterThan(10);

    for (let cible = debut + 1; cible <= fin; cible += 1) {
      for (const apresEffet of [false, true]) {
        const b = await creerBanc();
        const f = await fichePrete(b);
        expect(b.claude.compterAppels()).toBe(debut);
        b.etat.regle = (_op, n) => (n === cible ? { code: 'unavailable', apresEffet } : null);
        const issue = await lancer(b, f);
        b.etat.regle = null;

        // Démarrage suivant.
        const base = await b.depot.charger();
        const avantLots = b.base.classeurV2!.lots.length;
        expect(base.classeurV2!.lots.length).toBeGreaterThanOrEqual(avantLots);
        expect(base.classeurV2!.lots.length).toBeLessThanOrEqual(avantLots + 1);
        const { fiches } = await b.reception.lister();
        const apres = (await reprendreFiches(fiches, base, b.reception)).find(
          (x) => x.id === f.id,
        )!;
        const ecrites = base.classeurV2!.lots.length - avantLots;
        const contexte = `appel ${cible - debut} apresEffet=${apresEffet} issue=${issue.type}`;

        if (apres.statut === 'enregistree') {
          expect(ecrites, contexte).toBe(1);
          expect(
            base.classeurV2!.lots.filter((l) => l.numeroLot === apres.resultat!.numeroLot),
            contexte,
          ).toHaveLength(1);
        } else {
          // Jamais « enregistrement » après la reprise : soit écrite, soit à valider sans ligne.
          expect(apres.statut, contexte).toBe('a_valider');
          expect(ecrites, contexte).toBe(0);
          // Revalider ne doit jamais produire une seconde ligne pour cette fiche.
          b.base = base;
          const reprise = attendue(await lancer(b, apres));
          expect(reprise.base.classeurV2!.lots.length, contexte).toBe(avantLots + 1);
        }
        // Une base valide dans tous les cas.
        await lireClasseurV2((await b.depot.charger()).octets);
      }
    }
  }, 900_000);
});

describe('hors parcours', () => {
  it('une fiche déjà enregistrée n’est pas retraitée par la reprise', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const issue = attendue(await lancer(b, f));
    const { fiches } = await b.reception.lister();
    const repris = await reprendreFiches(fiches, issue.base, b.reception);
    expect(repris.find((x) => x.id === f.id)).toMatchObject({ statut: 'enregistree' });
    expect(ErreurEcriture).toBeDefined();
  });
});

describe('enregistrerFiche : D-03, D-05, D-06', () => {
  it('fiche en enregistrement : a_verifier, aucun appel, aucun upload', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const enCours: FicheReception = { ...f, statut: 'enregistrement' };
    const avant = b.claude.journal().length;
    const issue = refusee(await lancer(b, enCours));
    expect(issue.code).toBe('a_verifier');
    expect(issue.message).toBe(MESSAGE_A_VERIFIER);
    expect(b.claude.journal().length).toBe(avant);
  });

  it('base en repli : rien n’est écrit', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    b.base = { ...b.base, repli: true };
    const avant = b.claude.journal().length;
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('base_en_repli');
    expect(issue.message).toBe(MESSAGE_BASE_EN_REPLI);
    expect(b.claude.journal().length).toBe(avant);
  });

  it('accusé perdu sur le pointeur : fiche laissée en enregistrement, journal intact', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    b.etat.regle = (op, _n, c) =>
      op === 'db.set' && c === 'base/pointeur' ? { code: 'unavailable', apresEffet: true } : null;
    const issue = refusee(await lancer(b, f));
    b.etat.regle = null;
    expect(issue.code).toBe('injoignable');
    expect(issue.message).toBe(MESSAGE_INTERROMPU);
    expect(issue.fiche.statut).toBe('enregistrement');
    const doc = docDe(b, f.id);
    expect(doc.statut).toBe('enregistrement');
    expect(doc.journal).toMatchObject({
      especeEcrite: 'Genre-test alpha',
      dateReceptionSerie: 46359,
      seqAvant: b.base.seq,
    });
    expect(doc.journal!.numeroRetenu).toMatch(/^[0-9]{6}$/);
  });

  it('panne sur l’upload (avant set) : échec certain, à valider, journal conservé', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    b.etat.regle = (op) => (op === 'assets.upload' ? { code: 'unavailable' } : null);
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('injoignable');
    expect(issue.message).toBe(MESSAGE_NON_ENREGISTREE);
    const doc = docDe(b, f.id);
    expect(doc.statut).toBe('a_valider');
    expect(doc.journal).not.toBeNull();
  });

  it('relecture ratée après succès : enregistree sans base, seqBase du dépôt, photo rattachée', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    // Panne seulement sur la lecture du texte du classeur, après l'écriture.
    let ecrit = false;
    b.etat.regle = (op, _n, c) => {
      if (op === 'db.set' && c === 'base/pointeur') ecrit = true;
      if (ecrit && op === 'db.get' && c === 'base/pointeur') return { code: 'unavailable' };
      return null;
    };
    const issue = await lancer(b, f);
    b.etat.regle = null;
    if (issue.type !== 'enregistree') throw new Error('enregistrement attendu');
    expect(issue.base).toBeNull();
    expect(issue.photoAttachee).toBe(true);
    expect(issue.fiche.statut).toBe('enregistree');
    expect(issue.fiche.resultat?.seqBase).toBe(b.base.seq + 1);
    expect(docDe(b, f.id).statut).toBe('enregistree');
    expect(await nbLignesNumero(b, issue.numeroLot)).toBe(1);
  });

  it('reprendreFiches en repli : fiches inchangées, aucune écriture', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const enCours: FicheReception = { ...f, statut: 'enregistrement' };
    const avant = b.claude.journal().length;
    const sortie = await reprendreFiches([enCours], { ...b.base, repli: true }, b.reception);
    expect(sortie).toEqual([enCours]);
    expect(b.claude.journal().length).toBe(avant);
  });
});

describe('enregistrerFiche et reprendreFiches : 04.2 D-02, D-03', () => {
  const journalAbsent = (b: Banc, seqAvant: number): NonNullable<FicheReception['journal']> => ({
    numeroRetenu: '999999',
    especeEcrite: 'Genre-test alpha',
    dateReceptionSerie: 46359,
    seqAvant,
    debuteLe: b.horloge.t.toISOString(),
  });
  async function enCoursAbsent(b: Banc, seqAvant: number): Promise<FicheReception> {
    const f = await fichePrete(b);
    const enCours: FicheReception = {
      ...f,
      statut: 'enregistrement',
      journal: journalAbsent(b, seqAvant),
    };
    await b.reception.ecrire(enCours);
    return enCours;
  }

  it('reprise, lot absent, base non confirmée : fiche inchangée, aucun ecrire', async () => {
    const b = await creerBanc();
    const enCours = await enCoursAbsent(b, b.base.seq);
    const avant = b.claude.journal().length;
    const [r] = await reprendreFiches([enCours], { ...b.base, confirmee: false }, b.reception);
    expect(r).toEqual(enCours);
    expect(b.claude.journal().length).toBe(avant);
    expect(docDe(b, enCours.id).statut).toBe('enregistrement');
  });

  it('reprise, lot absent, base confirmée en retard (seq < seqAvant) : fiche inchangée', async () => {
    const b = await creerBanc();
    const enCours = await enCoursAbsent(b, b.base.seq + 1);
    const [r] = await reprendreFiches([enCours], b.base, b.reception);
    expect(r).toEqual(enCours);
    expect(docDe(b, enCours.id).statut).toBe('enregistrement');
  });

  it.each([0, 1])(
    'reprise, lot absent, base confirmée seq = seqAvant + %i : remise à valider, journal conservé',
    async (ecart) => {
      const b = await creerBanc();
      const enCours = await enCoursAbsent(b, b.base.seq - ecart);
      const [r] = await reprendreFiches([enCours], b.base, b.reception);
      expect(r!.statut).toBe('a_valider');
      expect(r!.journal).toEqual(enCours.journal);
      expect(docDe(b, enCours.id).statut).toBe('a_valider');
    },
  );

  it('reprise, lot présent, base non confirmée : fiche enregistrée', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const ok = attendue(await lancer(b, f));
    const enCours: FicheReception = { ...ok.fiche, statut: 'enregistrement', resultat: null };
    const [r] = await reprendreFiches([enCours], { ...ok.base, confirmee: false }, b.reception);
    expect(r!.statut).toBe('enregistree');
  });

  it('fiche à journal dont le lot est en base : enregistree, aucun upload ni ajout de ligne', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const ok = attendue(await lancer(b, f));
    const relancee: FicheReception = { ...ok.fiche, statut: 'a_valider', resultat: null };
    // État préparé directement (04.3 D-01 : une fiche « enregistree » n'est plus réécrite par le dépôt) :
    // le lot est en base mais le document est resté « enregistrement ».
    const db = (await b.claude.use('db'))!;
    await db
      .doc(`reception/${f.id}`)
      .set({ ...ok.fiche, statut: 'enregistrement', resultat: null } as unknown as Record<
        string,
        unknown
      >);
    b.base = ok.base;
    const enregistrer = vi.spyOn(b.depot, 'enregistrer');
    const avant = b.claude.journal().filter((l) => l.startsWith('assets.upload')).length;
    const issue = attendue(await lancer(b, relancee));
    expect(enregistrer).not.toHaveBeenCalled();
    expect(b.claude.journal().filter((l) => l.startsWith('assets.upload')).length).toBe(avant);
    expect(issue.fiche.statut).toBe('enregistree');
    expect(issue.numeroLot).toBe(ok.numeroLot);
    expect(issue.ligne).toBe(ok.ligne);
    expect(issue.fiche.resultat?.numeroLot).toBe(ok.numeroLot);
    expect(issue.photoAttachee).toBe(true);
    expect(await nbLignesNumero(b, ok.numeroLot)).toBe(1);
  });

  it('même fiche, base non confirmée : refus injoignable, aucune écriture', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const ok = attendue(await lancer(b, f));
    const relancee: FicheReception = { ...ok.fiche, statut: 'a_valider', resultat: null };
    b.base = { ...ok.base, confirmee: false };
    const enregistrer = vi.spyOn(b.depot, 'enregistrer');
    const avant = b.claude.journal().length;
    const issue = refusee(await lancer(b, relancee));
    expect(issue.code).toBe('injoignable');
    expect(issue.message).toBe(MESSAGE_NON_ENREGISTREE);
    expect(enregistrer).not.toHaveBeenCalled();
    expect(b.claude.journal().filter((l) => l.startsWith('db.set')).length).toBe(
      b.claude
        .journal()
        .slice(0, avant)
        .filter((l) => l.startsWith('db.set')).length,
    );
  });

  it('fiche à journal dont le lot est absent de la base confirmée : enregistrement normal', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const avecJournal: FicheReception = { ...f, journal: journalAbsent(b, b.base.seq) };
    const issue = attendue(await lancer(b, avecJournal));
    expect(issue.numeroLot).not.toBe('999999');
    expect(await nbLignesNumero(b, issue.numeroLot)).toBe(1);
    expect(issue.fiche.journal?.numeroRetenu).toBe(issue.numeroLot);
  });

  it('relecture non confirmée après succès : enregistree avec base null', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const reelle = b.depot.charger.bind(b.depot);
    vi.spyOn(b.depot, 'charger').mockImplementation(async () => ({
      ...(await reelle()),
      confirmee: false,
    }));
    const issue = await lancer(b, f);
    if (issue.type !== 'enregistree') throw new Error('enregistrement attendu');
    expect(issue.base).toBeNull();
    expect(issue.fiche.statut).toBe('enregistree');
  });
});

describe('enregistrerFiche : 04.3 D-02, D-03', () => {
  const JOURNAL_AUTRE = {
    numeroRetenu: '260001',
    especeEcrite: 'ASP',
    dateReceptionSerie: 46000,
    seqAvant: 0,
    debuteLe: '2026-01-01T00:00:00.000Z',
  };

  it('fiche en mémoire « enregistree » : refus deja_traitee, aucun appel au factice', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const avant = b.claude.compterAppels();
    const issue = refusee(await lancer(b, { ...f, statut: 'enregistree' }));
    expect(issue.code).toBe('deja_traitee');
    expect(issue.message).toBe(MESSAGE_DEJA_TRAITEE);
    expect(b.claude.compterAppels()).toBe(avant);
  });

  it('document « enregistrement » d’un autre journal : refus deja_traitee, document relu rendu', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const db = (await b.claude.use('db'))!;
    await db
      .doc(`reception/${f.id}`)
      .set({ ...f, statut: 'enregistrement', journal: JOURNAL_AUTRE } as unknown as Record<
        string,
        unknown
      >);
    const avant = b.claude.journal().length;
    const issue = refusee(await lancer(b, f));
    expect(issue.code).toBe('deja_traitee');
    expect(issue.fiche.statut).toBe('enregistrement');
    expect(b.claude.journal().slice(avant)).not.toContain('assets.upload');
    expect(docDe(b, f.id).journal).toEqual(JOURNAL_AUTRE);
  });

  it('relecture servie par le cache : refus injoignable, ni journal ni upload', async () => {
    let cache = false;
    const claude = creerClaudeFactice({
      maintenant: () => Date.parse('2026-12-07T09:00:00Z'),
      fromCache: (chemin) => cache && chemin.startsWith('reception/'),
    });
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
    const base = await depot.charger();
    const reception = creerDepotReception({ db, assets, horloge: () => MAINTENANT });
    const f = await reception.creer({ source: 'manuelle', photo: null });
    const prete: FicheReception = {
      ...f,
      statut: 'a_valider',
      saisie: { textes: { ...SAISIE_OK }, origineNumero: 'propose', horsListe: [] },
    };
    await reception.ecrire(prete);
    cache = true;
    const avant = claude.journal().length;
    const issue = refusee(
      await enregistrerFiche(prete, {
        depot,
        reception,
        base,
        horloge: () => MAINTENANT,
        numerosFile: [],
      }),
    );
    expect(issue.code).toBe('injoignable');
    expect(issue.message).toBe(MESSAGE_NON_ENREGISTREE);
    const appels = claude.journal().slice(avant);
    expect(appels).not.toContain(`db.set reception/${f.id}`);
    expect(appels).not.toContain('assets.upload');
  });

  it('document « enregistrement » du même journal (remise ratée) : l’enregistrement continue', async () => {
    const b = await creerBanc();
    const f = await fichePrete(b);
    const journal = {
      numeroRetenu: '999999',
      especeEcrite: 'Genre-test alpha',
      dateReceptionSerie: 46359,
      seqAvant: b.base.seq,
      debuteLe: b.horloge.t.toISOString(),
    };
    const db = (await b.claude.use('db'))!;
    await db
      .doc(`reception/${f.id}`)
      .set({ ...f, statut: 'enregistrement', journal } as unknown as Record<string, unknown>);
    const issue = attendue(await lancer(b, { ...f, journal }));
    expect(await nbLignesNumero(b, issue.numeroLot)).toBe(1);
    expect(docDe(b, f.id).statut).toBe('enregistree');
  });
});

describe('reexaminerFiches (04.5 C2)', () => {
  const RESULTAT_FICTIF = {
    numeroLot: '999999',
    ligne: 99,
    seqBase: 99,
    enregistreLe: '2026-12-07T09:01:00Z',
    photoAttachee: false,
  };
  const journalAbsent = (b: Banc, seqAvant: number): NonNullable<FicheReception['journal']> => ({
    numeroRetenu: '999999',
    especeEcrite: 'Genre-test alpha',
    dateReceptionSerie: 46359,
    seqAvant,
    debuteLe: b.horloge.t.toISOString(),
  });
  /** Fiche « enregistree » stockée dont le lot n'est pas dans la base du banc. */
  async function enregistreeAbsente(b: Banc, seqAvant = b.base.seq): Promise<FicheReception> {
    const f = await fichePrete(b);
    const finale: FicheReception = {
      ...f,
      statut: 'enregistree',
      journal: journalAbsent(b, seqAvant),
      resultat: RESULTAT_FICTIF,
    };
    await b.reception.ecrire(finale);
    return finale;
  }

  it('lot présent : inchangée ; lot disparu : à valider avec son message, document mis à jour', async () => {
    const b = await creerBanc();
    expect(b.base.confirmee).toBe(true);
    const a = attendue(await lancer(b, await fichePrete(b))).fiche;
    const baseApresA = await b.depot.charger();
    const fb = await fichePrete(b);
    const issueB = await enregistrerFiche(fb, {
      depot: b.depot,
      reception: b.reception,
      base: baseApresA,
      horloge: () => b.horloge.t,
      numerosFile: [],
    });
    const fbEnregistree = attendue(issueB).fiche;
    // Retour à la version d'après A : B n'y est plus.
    const sortie = await reexaminerFiches([a, fbEnregistree], baseApresA, b.reception);
    expect(sortie[0]).toEqual(a);
    expect(sortie[1]).toMatchObject({
      statut: 'a_valider',
      resultat: null,
      erreurLecture: CODE_LOT_ABSENT_APRES_RETOUR,
      journal: fbEnregistree.journal,
    });
    expect(docDe(b, fb.id).statut).toBe('a_valider');
    expect(docDe(b, fb.id).erreurLecture).toBe(CODE_LOT_ABSENT_APRES_RETOUR);
    expect(docDe(b, a.id).statut).toBe('enregistree');
    expect(MESSAGE_LOT_ABSENT_APRES_RETOUR).toBe(
      "Ce lot n'est plus dans la base après le retour à une version précédente. Vérifiez la fiche et validez-la à nouveau.",
    );
  });

  it.each([
    ['en repli', { repli: true }],
    ['non confirmée', { confirmee: false }],
  ] as const)('base %s : fiches rendues telles quelles, aucune écriture', async (_n, ecart) => {
    const b = await creerBanc();
    const f = await enregistreeAbsente(b);
    const avant = b.claude.journal().length;
    const sortie = await reexaminerFiches([f], { ...b.base, ...ecart }, b.reception);
    expect(sortie).toEqual([f]);
    expect(b.claude.journal().length).toBe(avant);
    expect(docDe(b, f.id).statut).toBe('enregistree');
  });

  it('base plus ancienne que le journal (seqAvant > seq) : inchangée, aucune écriture', async () => {
    const b = await creerBanc();
    const f = await enregistreeAbsente(b, b.base.seq + 1);
    const avant = b.claude.journal().length;
    expect(await reexaminerFiches([f], b.base, b.reception)).toEqual([f]);
    expect(b.claude.journal().length).toBe(avant);
  });

  it('fiche « enregistree » sans journal : inchangée', async () => {
    const b = await creerBanc();
    const f = await enregistreeAbsente(b);
    const sansJournal: FicheReception = { ...f, journal: null };
    expect(await reexaminerFiches([sansJournal], b.base, b.reception)).toEqual([sansJournal]);
    expect(docDe(b, f.id).statut).toBe('enregistree');
  });

  it('fiche « enregistrement » : même résultat que reprendreFiches', async () => {
    const statutsApres = async (fn: typeof reprendreFiches) => {
      const b = await creerBanc();
      const presente = attendue(await lancer(b, await fichePrete(b)));
      const base = await b.depot.charger();
      const enCoursPresente: FicheReception = {
        ...presente.fiche,
        statut: 'enregistrement',
        resultat: null,
      };
      const f = await fichePrete(b);
      const enCoursAbsente: FicheReception = {
        ...f,
        statut: 'enregistrement',
        journal: journalAbsent(b, base.seq),
      };
      await b.reception.ecrire(enCoursAbsente);
      const sortie = await fn([enCoursPresente, enCoursAbsente], base, b.reception);
      return sortie.map((x) => ({
        statut: x.statut,
        erreurLecture: x.erreurLecture,
        numero: x.resultat?.numeroLot ?? null,
        doc: docDe(b, x.id).statut,
      }));
    };
    const attendus = await statutsApres(reprendreFiches);
    expect(attendus.map((x) => x.statut)).toEqual(['enregistree', 'a_valider']);
    expect(await statutsApres(reexaminerFiches)).toEqual(attendus);
  });

  it('écriture refusée journal_different : la fiche rendue est le document stocké', async () => {
    const b = await creerBanc();
    const f = await enregistreeAbsente(b);
    const stocke = docDe(b, f.id);
    const memoire: FicheReception = {
      ...f,
      journal: { ...f.journal!, debuteLe: '2026-01-01T00:00:00.000Z' },
    };
    const [r] = await reexaminerFiches([memoire], b.base, b.reception);
    expect(r).toEqual(stocke);
    expect(docDe(b, f.id).statut).toBe('enregistree');
  });

  it('lotEnregistreAbsent : vrai seulement pour une fiche enregistrée à journal sans lot correspondant', async () => {
    const b = await creerBanc();
    const ok = attendue(await lancer(b, await fichePrete(b)));
    const lots = ok.base.classeurV2!.lots;
    const j: NonNullable<FicheReception['journal']> = { ...ok.fiche.journal! };
    delete j.identifiant;
    expect(lotEnregistreAbsent(ok.fiche, lots)).toBe(false);
    // Journal portant un identifiant : seul l'identifiant compte.
    expect(
      lotEnregistreAbsent(
        { ...ok.fiche, journal: { ...ok.fiche.journal!, identifiant: 'GTA-999999' } },
        lots,
      ),
    ).toBe(true);
    // Journal du cycle 1 (sans identifiant) : numéro, espèce et date.
    expect(lotEnregistreAbsent({ ...ok.fiche, journal: j }, lots)).toBe(false);
    expect(
      lotEnregistreAbsent({ ...ok.fiche, journal: { ...j, numeroRetenu: '999999' } }, lots),
    ).toBe(true);
    expect(
      lotEnregistreAbsent({ ...ok.fiche, journal: { ...j, especeEcrite: 'Autre' } }, lots),
    ).toBe(true);
    expect(
      lotEnregistreAbsent({ ...ok.fiche, journal: { ...j, dateReceptionSerie: 1 } }, lots),
    ).toBe(true);
    expect(lotEnregistreAbsent({ ...ok.fiche, journal: null }, lots)).toBe(false);
    const autreJournal = { ...j, numeroRetenu: '999999' };
    expect(
      lotEnregistreAbsent({ ...ok.fiche, statut: 'a_valider', journal: autreJournal }, lots),
    ).toBe(false);
    expect(
      lotEnregistreAbsent({ ...ok.fiche, statut: 'enregistrement', journal: autreJournal }, lots),
    ).toBe(false);
  });
});

// Sonde de l'audit senior 2 (DS2-01), assertions inversées : Y est lancée sans réservation
// (numerosFile vide) pour que le rapprochement strict (D-02) tienne seul ; les numéros réservés
// (D-01) sont testés au niveau du store.
describe('DS2-01 : numéro du journal repris par une autre fiche (07.2 D-02, D-04)', () => {
  it('échec certain : X revalidée est écrite sous un autre numéro, la photo de Y reste à Y', async () => {
    const b = await creerBanc();
    const x = await fichePrete(b, { masseTriee: '900', remarques: 'Fiche X' });
    b.etat.regle = (op, _n, c) =>
      op === 'db.acquire' && c === 'base/verrou' ? { code: 'unavailable' } : null;
    const iX1 = refusee(await lancer(b, x));
    b.etat.regle = null;
    expect(iX1.code).toBe('injoignable');
    expect(iX1.fiche.statut).toBe('a_valider');
    const idX = iX1.fiche.journal!.identifiant!;
    const numeroX = iX1.fiche.journal!.numeroRetenu;
    expect(Object.values(iX1.fiche.journal!.valeursStock!)).toContainEqual({
      type: 'texte',
      valeur: idX,
    });
    expect(Object.values(iX1.fiche.journal!.valeursStock!)).toContainEqual({
      type: 'nombre',
      valeur: 900,
    });

    const y = await fichePrete(b, { masseTriee: '400', remarques: 'Fiche Y' });
    const iY = attendue(await lancer(b, y));
    expect(iY.numeroLot).toBe(numeroX);
    expect((b.claude.inspecter().docs[`photos/${idX}`] as { ficheId: string }).ficheId).toBe(y.id);
    b.base = iY.base;

    const iX2 = attendue(await lancer(b, iX1.fiche));
    expect(iX2.numeroLot).not.toBe(numeroX);
    expect(iX2.base.classeurV2.lots.length).toBe(iY.base.classeurV2.lots.length + 1);
    expect(iX2.base.seq).toBe(iY.base.seq + 1);
    const lots = iX2.base.classeurV2.lots;
    expect(lots.find((l) => l.identifiant === `GTA-${iX2.numeroLot}`)!.masseTrieeG).toBe(900);
    expect(lots.find((l) => l.identifiant === idX)!.masseTrieeG).toBe(400);
    const docs = b.claude.inspecter().docs as Record<string, { ficheId: string }>;
    expect(docs[`photos/${idX}`]!.ficheId).toBe(y.id);
    expect(docs[`photos/GTA-${iX2.numeroLot}`]!.ficheId).toBe(x.id);
    expect(docDe(b, x.id).statut).toBe('enregistree');
    expect(docDe(b, x.id).resultat!.numeroLot).toBe(iX2.numeroLot);
  });

  it('issue inconnue : la reprise ne conclut pas X sur le lot de Y ; X revalidée est écrite sous un autre numéro', async () => {
    const b = await creerBanc();
    const x = await fichePrete(b, { masseTriee: '900', remarques: 'Fiche X' });
    b.etat.regle = (op, _n, c) =>
      op === 'db.set' && c === 'base/pointeur' ? { code: 'unavailable' } : null;
    const iX1 = refusee(await lancer(b, x));
    b.etat.regle = null;
    expect(iX1.fiche.statut).toBe('enregistrement');
    const journalX = iX1.fiche.journal!;
    b.base = await b.depot.charger();
    expect(b.base.seq).toBe(journalX.seqAvant);

    const y = await fichePrete(b, { masseTriee: '400', remarques: 'Fiche Y' });
    const iY = attendue(await lancer(b, y));
    expect(iY.numeroLot).toBe(journalX.numeroRetenu);
    b.base = iY.base;

    const [reprise] = await reprendreFiches([iX1.fiche], iY.base, b.reception);
    expect(reprise!.statut).toBe('a_valider');
    expect(reprise!.journal).toEqual(journalX);
    expect(docDe(b, x.id).statut).toBe('a_valider');
    const docs = () => b.claude.inspecter().docs as Record<string, { ficheId: string }>;
    expect(docs()[`photos/${journalX.identifiant}`]!.ficheId).toBe(y.id);
    expect(journalEnCollision(journalX, iY.base.classeurV2.lots)).toBe(true);

    const iX2 = attendue(await lancer(b, reprise!));
    expect(iX2.numeroLot).not.toBe(journalX.numeroRetenu);
    expect(iX2.base.classeurV2.lots.length).toBe(iY.base.classeurV2.lots.length + 1);
    expect(docs()[`photos/${journalX.identifiant}`]!.ficheId).toBe(y.id);
  });

  it('journalEnCollision : faux pour le lot de la fiche elle-même et pour un identifiant absent', async () => {
    const b = await creerBanc();
    const ok = attendue(await lancer(b, await fichePrete(b)));
    const lots = ok.base.classeurV2.lots;
    expect(journalEnCollision(ok.fiche.journal!, lots)).toBe(false);
    expect(journalEnCollision({ ...ok.fiche.journal!, identifiant: 'GTA-999999' }, lots)).toBe(
      false,
    );
  });

  it('journal sans valeursStock (antérieur à 07.2) : la reprise garde la règle de l’identifiant', async () => {
    const b = await creerBanc();
    const ok = attendue(await lancer(b, await fichePrete(b)));
    const sansValeurs = { ...ok.fiche.journal! };
    delete sansValeurs.valeursStock;
    const fiche: FicheReception = {
      ...ok.fiche,
      statut: 'enregistrement',
      resultat: null,
      journal: sansValeurs,
    };
    const db = (await b.claude.use('db'))!;
    await db.doc(`reception/${fiche.id}`).set(fiche as unknown as Record<string, unknown>);
    const [r] = await reprendreFiches([fiche], ok.base, b.reception);
    expect(r!.statut).toBe('enregistree');
  });

  it('geste après écriture : le lot complété depuis reste celui de la fiche, conclue sans seconde écriture', async () => {
    const b = await creerBanc();
    const ok = attendue(await lancer(b, await fichePrete(b)));
    const idFiche = ok.fiche.journal!.identifiant;
    const completee: BaseChargee = {
      ...ok.base,
      classeurV2: {
        ...ok.base.classeurV2,
        lots: ok.base.classeurV2.lots.map((l) =>
          l.identifiant === idFiche ? { ...l, dateTri: 46400 } : l,
        ),
      },
    };
    expect(journalEnCollision(ok.fiche.journal!, completee.classeurV2.lots)).toBe(false);
    const db = (await b.claude.use('db'))!;
    const enBase = (f: FicheReception) =>
      db.doc(`reception/${f.id}`).set(f as unknown as Record<string, unknown>);

    const enCours: FicheReception = { ...ok.fiche, statut: 'enregistrement', resultat: null };
    await enBase(enCours);
    const [r] = await reprendreFiches([enCours], completee, b.reception);
    expect(r!.statut).toBe('enregistree');

    await enBase(enCours);
    b.base = completee;
    const enregistrer = vi.spyOn(b.depot, 'enregistrer');
    const issue = attendue(await lancer(b, { ...ok.fiche, statut: 'a_valider', resultat: null }));
    expect(enregistrer).not.toHaveBeenCalled();
    expect(issue.numeroLot).toBe(ok.numeroLot);
  });
});

// Contre-sondes 2 et 3 de l'audit senior 2-2 (DS2-05, DS2-06), assertions inversées, et
// non-régression par les gestes réels : une seule règle « écrite ou pas » (07.3 D-01, D-02).
describe('07.3 : une seule règle de rapprochement de la réception (DS2-05, DS2-06)', () => {
  const geste = async (b: Banc, demande: DemandeGeste, base: BaseChargee) => {
    const i = await enregistrerGeste(demande, { depot: b.depot, base, horloge: () => b.horloge.t });
    if (i.type !== 'enregistree' || i.base === null)
      throw new Error('geste refusé : ' + JSON.stringify(i));
    return i.base;
  };
  const photoDe = (b: Banc, id: string) =>
    (b.claude.inspecter().docs[`photos/${id}`] as { ficheId: string }).ficheId;

  it('DS2-05 : X enregistrée, retour de version, Y reprend son numéro : le réexamen remet X à valider', async () => {
    const b = await creerBanc();
    const x = await fichePrete(b, { remarques: 'Fiche X' });
    const iX = attendue(await lancer(b, x));
    const n = iX.numeroLot;
    const idX = iX.fiche.journal!.identifiant!;
    await b.depot.restaurer(mini, { seqAttendu: iX.base.seq });
    b.base = await b.depot.charger();
    expect(b.base.classeurV2.lots.some((l) => l.identifiant === idX)).toBe(false);

    const y = await fichePrete(b, { masseTriee: '400', remarques: 'Fiche Y' });
    const iY = attendue(await lancer(b, y, []));
    expect(iY.numeroLot).toBe(n);
    const lotY = iY.base.classeurV2.lots.find((l) => l.identifiant === idX)!;
    expect(lotY.masseTrieeG).toBe(400);
    expect(lotY.remarques).toBe('Fiche Y');
    expect(Object.values(iX.fiche.journal!.valeursStock!)).toContainEqual({
      type: 'nombre',
      valeur: 900,
    });

    expect(lotEnregistreAbsent(iX.fiche, iY.base.classeurV2.lots)).toBe(true);
    const [r] = await reexaminerFiches([iX.fiche], iY.base, b.reception);
    expect(r!.statut).toBe('a_valider');
    expect(r!.erreurLecture).toBe(CODE_LOT_ABSENT_APRES_RETOUR);
    expect(docDe(b, x.id).statut).toBe('a_valider');
    expect(photoDe(b, idX)).toBe(y.id);
  });

  it('DS2-06 : X minimale en échec, Y complète prend son numéro : X revalidée est écrite sous un autre numéro', async () => {
    const b = await creerBanc();
    const x = await fichePrete(b, {}, { textes: { espece: 'GTA', dateReception: '03/12/26' } });
    b.etat.regle = (op, _n, c) =>
      op === 'db.acquire' && c === 'base/verrou' ? { code: 'unavailable' } : null;
    const iX1 = refusee(await lancer(b, x));
    b.etat.regle = null;
    expect(iX1.code).toBe('injoignable');
    expect(iX1.fiche.journal).not.toBeNull();
    const n = iX1.fiche.journal!.numeroRetenu;
    const idX = iX1.fiche.journal!.identifiant!;

    const y = await fichePrete(b, { masseTriee: '400', remarques: 'Fiche Y' });
    const iY = attendue(await lancer(b, y, []));
    expect(iY.numeroLot).toBe(n);
    b.base = iY.base;
    const lotsAvant = iY.base.classeurV2.lots.length;
    expect(journalEnCollision(iX1.fiche.journal!, iY.base.classeurV2.lots)).toBe(true);

    const iX2 = attendue(await lancer(b, iX1.fiche));
    expect(iX2.numeroLot).not.toBe(n);
    expect(iX2.base.classeurV2.lots.length).toBe(lotsAvant + 1);
    expect(photoDe(b, idX)).toBe(y.id);
    expect(photoDe(b, `GTA-${iX2.numeroLot}`)).toBe(x.id);
  });

  it('colonne non écrite et non complétable remplie : fiche non conclue pas reprise, fiche enregistrée absente (07.4 D-01)', async () => {
    const b = await creerBanc();
    const ok = attendue(await lancer(b, await fichePrete(b)));
    const idF = ok.fiche.journal!.identifiant!;
    expect(ok.fiche.journal!.valeursStock).not.toHaveProperty('Second client ou programme');
    const retouchee: BaseChargee = {
      ...ok.base,
      classeurV2: {
        ...ok.base.classeurV2,
        lots: ok.base.classeurV2.lots.map((l) =>
          l.identifiant === idF ? { ...l, secondClient: 'Programme Y' } : l,
        ),
      },
    };
    expect(journalEnCollision(ok.fiche.journal!, retouchee.classeurV2.lots)).toBe(true);
    const db = (await b.claude.use('db'))!;
    const enCours: FicheReception = { ...ok.fiche, statut: 'enregistrement', resultat: null };
    await db.doc(`reception/${enCours.id}`).set(enCours as unknown as Record<string, unknown>);
    const [r] = await reprendreFiches([enCours], retouchee, b.reception);
    expect(r!.statut).toBe('a_valider');
    expect(r!.journal).toEqual(ok.fiche.journal);
    // 07.4 D-01 : aucune retouche hors app n'existe ; une colonne non écrite et non complétable remplie désigne le lot d'une autre fiche, conclue ou non.
    expect(lotEnregistreAbsent(ok.fiche, retouchee.classeurV2.lots)).toBe(true);
  });

  it('non-régression : fiche écrite puis triée, testée et close par les gestes réels : retrouvée, jamais absente', async () => {
    const b = await creerBanc();
    const sansTri = Object.fromEntries(
      Object.entries(SAISIE_OK).filter(([k]) => k !== 'masseTriee' && k !== 'masseTrieeUnite'),
    ) as FicheReception['saisie']['textes'];
    const f = await fichePrete(b, {}, { textes: sansTri });
    const ok = attendue(await lancer(b, f));
    const idF = ok.fiche.journal!.identifiant!;
    expect(ok.fiche.journal!.valeursStock).not.toHaveProperty('Masse triée (g)');
    const dateSerie = serieDuJourLocal(b.horloge.t);
    let base = ok.base;
    base = await geste(
      b,
      { type: 'tri', saisie: { lot: idF, masseTexte: '150', dateSerie } },
      base,
    );
    base = await geste(
      b,
      { type: 'test', saisie: { lot: idF, type: 'germination', dateSerie, valeurTexte: '72' } },
      base,
    );
    base = await geste(
      b,
      {
        type: 'cloture',
        saisie: { lot: idF, cloture: 'Introuvable', motif: '', destination: '', dateSerie },
      },
      base,
    );
    const lot = base.classeurV2.lots.find((l) => l.identifiant === idF)!;
    expect(lot.masseTrieeG).toBe(150);
    expect(lot.dateTri).not.toBeNull();
    expect(lot.cloture).not.toBeNull();

    expect(lotEnregistreAbsent(ok.fiche, base.classeurV2.lots)).toBe(false);
    expect(journalEnCollision(ok.fiche.journal!, base.classeurV2.lots)).toBe(false);
    const db = (await b.claude.use('db'))!;
    const enCours: FicheReception = { ...ok.fiche, statut: 'enregistrement', resultat: null };
    await db.doc(`reception/${enCours.id}`).set(enCours as unknown as Record<string, unknown>);
    const [r] = await reprendreFiches([enCours], base, b.reception);
    expect(r!.statut).toBe('enregistree');
    await db.doc(`reception/${ok.fiche.id}`).set(ok.fiche as unknown as Record<string, unknown>);
    const [r2] = await reexaminerFiches([ok.fiche], base, b.reception);
    expect(r2!.statut).toBe('enregistree');
  });
});

// Contre-sonde N1 de l'audit senior 2-3 (DS2-10), assertions inversées : une seule règle,
// sans mode, pour les fiches conclues ou non (07.4 D-01).
describe('07.4 D-01 : une seule règle de rapprochement, sans mode (DS2-10)', () => {
  const photoDe = (b: Banc, id: string) =>
    (b.claude.inspecter().docs[`photos/${id}`] as { ficheId: string }).ficheId;

  it('N1 : X enregistrée presque vide, retour de version, Y complète reprend son numéro : le réexamen remet X à valider', async () => {
    const b = await creerBanc();
    const x = await fichePrete(b, {}, { textes: { espece: 'GTA', dateReception: '03/12/26' } });
    const iX = attendue(await lancer(b, x));
    const n = iX.numeroLot;
    const idX = iX.fiche.journal!.identifiant!;
    await b.depot.restaurer(mini, { seqAttendu: iX.base.seq });
    b.base = await b.depot.charger();
    expect(b.base.classeurV2.lots.some((l) => l.identifiant === idX)).toBe(false);

    const y = await fichePrete(b, { remarques: 'Fiche Y' });
    const iY = attendue(await lancer(b, y, []));
    expect(iY.numeroLot).toBe(n);
    const lotY = iY.base.classeurV2.lots.find((l) => l.identifiant === idX)!;
    expect(
      ligneRelueConforme('TabStock', lotY, iX.fiche.journal!.valeursStock!, 'completion'),
    ).toBe(true);
    expect(journalEnCollision(iX.fiche.journal!, iY.base.classeurV2.lots)).toBe(true);

    expect(lotEnregistreAbsent(iX.fiche, iY.base.classeurV2.lots)).toBe(true);
    const [r] = await reexaminerFiches([iX.fiche], iY.base, b.reception);
    expect(r!.statut).toBe('a_valider');
    expect(r!.erreurLecture).toBe(CODE_LOT_ABSENT_APRES_RETOUR);
    expect(docDe(b, x.id).statut).toBe('a_valider');
    expect(photoDe(b, idX)).toBe(y.id);
  });
});

// Contre-sonde N2 de l'audit senior 2-3 (DS2-11), assertions inversées : la photo est la seconde
// preuve avant de conclure une fiche par son journal (07.4 D-02).
describe('07.4 D-02 : la photo, seconde preuve avant de conclure (DS2-11)', () => {
  const photoDe = (b: Banc, id: string) =>
    (b.claude.inspecter().docs[`photos/${id}`] as { ficheId: string }).ficheId;

  /**
   * X presque vide en échec certain (écriture refusée par la plateforme : remise « a_valider » avec
   * son journal), puis Y, qui ne diffère de X que par la masse triée, prend le numéro de X.
   */
  async function xEnEchecPuisY(b: Banc) {
    const x = await fichePrete(b, {}, { textes: { espece: 'GTA', dateReception: '03/12/26' } });
    b.etat.regle = (op) => (op === 'assets.upload' ? { code: 'not_granted' } : null);
    const iX1 = refusee(await lancer(b, x));
    b.etat.regle = null;
    // Prémisses : X est en échec certain, à valider, avec son journal.
    expect(iX1.code).toBe('lecture_seule');
    expect(iX1.fiche.statut).toBe('a_valider');
    expect(docDe(b, x.id).statut).toBe('a_valider');
    expect(iX1.fiche.journal).not.toBeNull();
    const n = iX1.fiche.journal!.numeroRetenu;
    const idX = iX1.fiche.journal!.identifiant!;

    const y = await fichePrete(
      b,
      {},
      {
        textes: {
          espece: 'GTA',
          dateReception: '03/12/26',
          masseTriee: '400',
          masseTrieeUnite: 'g',
        },
      },
    );
    const iY = attendue(await lancer(b, y, []));
    expect(iY.numeroLot).toBe(n);
    b.base = iY.base;
    // La ligne seule ne distingue pas X de Y ; la photo, si.
    expect(journalEnCollision(iX1.fiche.journal!, iY.base.classeurV2.lots)).toBe(false);
    expect(photoDe(b, idX)).toBe(y.id);
    return { x, iX1, n, idX, y, iY };
  }

  it('N2, revalidation : X presque vide en échec, Y = X + masse triée prend son numéro : X est écrite sous un autre numéro, la photo de Y reste à Y', async () => {
    const b = await creerBanc();
    const { x, iX1, n, idX, y, iY } = await xEnEchecPuisY(b);
    const lotsAvant = iY.base.classeurV2.lots.length;

    const iX2 = attendue(await lancer(b, iX1.fiche));
    expect(iX2.numeroLot).not.toBe(n);
    expect(iX2.base.classeurV2.lots.length).toBe(lotsAvant + 1);
    expect(photoDe(b, idX)).toBe(y.id);
    expect(photoDe(b, `GTA-${iX2.numeroLot}`)).toBe(x.id);
    expect(docDe(b, x.id).statut).toBe('enregistree');
  });

  it('N2, revalidation avec un numéro proposé affiché : numero_change vers un autre numéro, photo de Y intacte, puis X écrite sous ce numéro', async () => {
    const b = await creerBanc();
    const { x, iX1, n, idX, y, iY } = await xEnEchecPuisY(b);
    const lotsAvant = iY.base.classeurV2.lots.length;
    // L'écran affichait le numéro proposé (origine « propose ») : la fiche le porte.
    const affichee: FicheReception = {
      ...iX1.fiche,
      saisie: {
        ...iX1.fiche.saisie,
        textes: { ...iX1.fiche.saisie.textes, numeroLot: n },
      },
    };
    const iR = refusee(await lancer(b, affichee));
    expect(iR.code).toBe('numero_change');
    expect(iR.numeroPropose).toBeDefined();
    expect(iR.numeroPropose).not.toBe(n);
    expect(photoDe(b, idX)).toBe(y.id);
    expect((await b.depot.charger()).classeurV2.lots.length).toBe(lotsAvant);

    const iX2 = attendue(await lancer(b, iR.fiche));
    expect(iX2.numeroLot).toBe(iR.numeroPropose);
    expect(iX2.base.classeurV2.lots.length).toBe(lotsAvant + 1);
    expect(photoDe(b, idX)).toBe(y.id);
    expect(photoDe(b, `GTA-${iX2.numeroLot}`)).toBe(x.id);
  });

  it('N2, reprise : X revient à valider, la photo de Y reste à Y', async () => {
    const b = await creerBanc();
    const { x, iX1, idX, y, iY } = await xEnEchecPuisY(b);
    const db = (await b.claude.use('db'))!;
    const enCours = { ...iX1.fiche, statut: 'enregistrement' as const };
    await db.doc(`reception/${x.id}`).set(enCours as unknown as Record<string, unknown>);

    const [r] = await reprendreFiches([enCours], iY.base, b.reception);
    expect(r!.statut).toBe('a_valider');
    expect(r!.journal).toEqual(iX1.fiche.journal);
    expect(docDe(b, x.id).statut).toBe('a_valider');
    expect(photoDe(b, idX)).toBe(y.id);
  });

  describe('iso-fonctionnel', () => {
    it.each([
      ['document absent', 'absent'],
      ['document sans ficheId', 'sans_fiche_id'],
      ['document de la fiche elle-même', 'propre'],
    ] as const)('iso-fonctionnel : une vraie reprise conclut, %s', async (_titre, cas) => {
      const b = await creerBanc();
      const db = (await b.claude.use('db'))!;
      const ok = attendue(await lancer(b, await fichePrete(b)));
      const idF = ok.fiche.journal!.identifiant!;
      const enCours = { ...ok.fiche, statut: 'enregistrement' as const, resultat: null };
      await db.doc(`reception/${ok.fiche.id}`).set(enCours as unknown as Record<string, unknown>);
      if (cas === 'absent') await db.doc(`photos/${idF}`).delete();
      if (cas === 'sans_fiche_id') {
        await db
          .doc(`photos/${idF}`)
          .set({ assetId: ok.fiche.photo!.assetId, creeLe: '2026-01-01T00:00:00.000Z' });
      }

      const [r] = await reprendreFiches([enCours], ok.base, b.reception);
      expect(r!.statut).toBe('enregistree');
      expect((b.claude.inspecter().docs[`photos/${idF}`] as { ficheId: string }).ficheId).toBe(
        ok.fiche.id,
      );
    });
  });

  it('panne de lecture du document photos/ : ni la reprise ni la revalidation ne concluent', async () => {
    const b = await creerBanc();
    const db = (await b.claude.use('db'))!;
    const ok = attendue(await lancer(b, await fichePrete(b)));
    const idF = ok.fiche.journal!.identifiant!;
    const panne = (op: OperationFactice, _n: number, c?: string) =>
      op === 'db.get' && c === `photos/${idF}` ? { code: 'unavailable' } : null;

    // Reprise
    const enCours = { ...ok.fiche, statut: 'enregistrement' as const, resultat: null };
    await db.doc(`reception/${ok.fiche.id}`).set(enCours as unknown as Record<string, unknown>);
    b.etat.regle = panne;
    const [r] = await reprendreFiches([enCours], ok.base, b.reception);
    b.etat.regle = null;
    expect(r).toEqual(enCours);
    expect(docDe(b, ok.fiche.id).statut).toBe('enregistrement');

    // Revalidation
    const aValider = { ...ok.fiche, statut: 'a_valider' as const, resultat: null };
    await db.doc(`reception/${ok.fiche.id}`).set(aValider as unknown as Record<string, unknown>);
    b.base = ok.base;
    const enregistrer = vi.spyOn(b.depot, 'enregistrer');
    b.etat.regle = panne;
    const i = refusee(await lancer(b, aValider));
    b.etat.regle = null;
    expect(i.code).toBe('injoignable');
    expect(i.message).toBe(MESSAGE_NON_ENREGISTREE);
    expect(i.fiche.statut).toBe('a_valider');
    expect(enregistrer).not.toHaveBeenCalled();
    expect((b.claude.inspecter().docs[`photos/${idF}`] as { ficheId: string }).ficheId).toBe(
      ok.fiche.id,
    );
  });
});

// Contre-sonde M1 de l'audit senior 2-4 (DS2-13), assertions inversées : quand la photo du lot
// désigne une autre fiche, la ligne départage (07.5 D-01, mode 'ajout').
describe('07.5 D-01 : départage par la ligne quand la photo désigne une autre fiche (DS2-13)', () => {
  const photoDe = (b: Banc, id: string): string | null =>
    (b.claude.inspecter().docs[`photos/${id}`] as { ficheId?: string } | undefined)?.ficheId ??
    null;

  /**
   * Scénario M1, étapes 1 à 3 : X presque vide en échec, Y = X + masse triée prend son numéro mais
   * son rattachement de photo échoue, puis X revalidée est conclue à tort sur le lot de Y et pose
   * sa photo. Ce dernier point est le résidu DS2-11/DS2-06 du backlog 999.4, non corrigé ici.
   */
  async function m1JusquaXConclue(b: Banc) {
    const x = await fichePrete(b, {}, { textes: { espece: 'GTA', dateReception: '03/12/26' } });
    b.etat.regle = (op) => (op === 'assets.upload' ? { code: 'not_granted' } : null);
    const iX1 = refusee(await lancer(b, x));
    b.etat.regle = null;
    expect(iX1.code).toBe('lecture_seule');
    expect(iX1.fiche.statut).toBe('a_valider');
    expect(iX1.fiche.journal).not.toBeNull();
    const n = iX1.fiche.journal!.numeroRetenu;
    const idX = iX1.fiche.journal!.identifiant!;

    const y = await fichePrete(
      b,
      {},
      {
        textes: {
          espece: 'GTA',
          dateReception: '03/12/26',
          masseTriee: '400',
          masseTrieeUnite: 'g',
        },
      },
    );
    b.etat.regle = (op, _n, c) =>
      op === 'db.set' && c?.startsWith('photos/') ? { code: 'unavailable' } : null;
    const iY = attendue(await lancer(b, y, []));
    b.etat.regle = null;
    expect(iY.numeroLot).toBe(n);
    expect(iY.photoAttachee).toBe(false);
    expect(photoDe(b, idX)).toBeNull();
    b.base = iY.base;
    const yStockee = (await b.reception.lireHorsCache(y.id))!;
    expect(yStockee.statut).toBe('enregistrement');
    const lotsApresY = iY.base.classeurV2.lots.length;
    const lotY = iY.base.classeurV2.lots.find((l) => l.identifiant === idX)!;

    // Prémisses du départage : Y explique toute la ligne, X non.
    expect(ligneRelueConforme('TabStock', lotY, yStockee.journal!.valeursStock!, 'ajout')).toBe(
      true,
    );
    expect(ligneRelueConforme('TabStock', lotY, iX1.fiche.journal!.valeursStock!, 'ajout')).toBe(
      false,
    );

    // X revalidée : conclue à tort sur le lot de Y (résidu DS2-11/DS2-06, backlog 999.4).
    const iX2 = attendue(await lancer(b, iX1.fiche));
    expect(iX2.numeroLot).toBe(n);
    expect(photoDe(b, idX)).toBe(x.id);
    return { x, iX1, n, idX, y, iY, yStockee, lotsApresY };
  }

  it('M1, reprise : Y écrite sans sa photo, X conclue à tort sur son lot : Y est conclue, un seul lot, la photo redevient celle de Y', async () => {
    const b = await creerBanc();
    const { y, n, idX, yStockee, lotsApresY } = await m1JusquaXConclue(b);
    const avant = b.claude.journal().length;
    const [yr] = await reprendreFiches([yStockee], b.base, b.reception);
    const ops = b.claude.journal().slice(avant);

    expect(yr!.statut).toBe('enregistree');
    expect(yr!.resultat?.numeroLot).toBe(n);
    expect(yr!.resultat?.photoAttachee).toBe(true);
    expect(docDe(b, y.id).statut).toBe('enregistree');
    expect(photoDe(b, idX)).toBe(y.id);
    const apres = await b.depot.charger();
    expect(apres.classeurV2.lots.length).toBe(lotsApresY);
    expect(apres.classeurV2.lots.filter((l) => l.masseTrieeG === 400).length).toBe(1);
    // Aucune lecture nouvelle : une seule lecture de photos/, aucune écriture de la base.
    expect(ops.filter((l) => l.startsWith('db.get photos/')).length).toBe(1);
    expect(ops.some((l) => l.startsWith('assets.upload'))).toBe(false);
    expect(ops.some((l) => l.startsWith('db.set base/'))).toBe(false);
    expect(refusee(await lancer(b, yr!)).code).toBe('deja_traitee');
  });

  it('M1, revalidation : une fiche à valider dont le lot porte exactement ses valeurs est conclue sans seconde écriture', async () => {
    const b = await creerBanc();
    const { y, n, idX, yStockee, lotsApresY } = await m1JusquaXConclue(b);
    // État atteint par la reprise de 07.4, ou après deux retours de version (lot retiré puis
    // restauré) ; testé au niveau de la fonction, faute de chemin court dans le banc.
    const yAValider: FicheReception = { ...yStockee, statut: 'a_valider' };
    const db = (await b.claude.use('db'))!;
    await db.doc(`reception/${y.id}`).set(yAValider as unknown as Record<string, unknown>);
    const enregistrer = vi.spyOn(b.depot, 'enregistrer');
    const iY2 = attendue(await lancer(b, yAValider));

    expect(iY2.numeroLot).toBe(n);
    expect(enregistrer).not.toHaveBeenCalled();
    expect(iY2.fiche.statut).toBe('enregistree');
    expect(docDe(b, y.id).statut).toBe('enregistree');
    expect(photoDe(b, idX)).toBe(y.id);
    const apres = await b.depot.charger();
    expect(apres.classeurV2.lots.length).toBe(lotsApresY);
    expect(apres.classeurV2.lots.filter((l) => l.masseTrieeG === 400).length).toBe(1);
  });

  it('journal sans valeursStock (antérieur à 07.2) : pas de départage, la reprise remet à valider', async () => {
    const b = await creerBanc();
    const ok = attendue(await lancer(b, await fichePrete(b)));
    const idF = ok.fiche.journal!.identifiant!;
    const db = (await b.claude.use('db'))!;
    await db.doc(`photos/${idF}`).set({
      assetId: ok.fiche.photo!.assetId,
      ficheId: 'fiche-autre',
      creeLe: '2026-01-01T00:00:00.000Z',
    });
    const sansValeurs = { ...ok.fiche.journal! };
    delete sansValeurs.valeursStock;
    const fiche: FicheReception = {
      ...ok.fiche,
      statut: 'enregistrement',
      resultat: null,
      journal: sansValeurs,
    };
    await db.doc(`reception/${fiche.id}`).set(fiche as unknown as Record<string, unknown>);
    const [r] = await reprendreFiches([fiche], ok.base, b.reception);
    expect(r!.statut).toBe('a_valider');
    expect(photoDe(b, idF)).toBe('fiche-autre');
  });
});
