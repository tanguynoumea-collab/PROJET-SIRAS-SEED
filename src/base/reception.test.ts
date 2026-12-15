import { describe, expect, it } from 'vitest';
import { creerClaudeFactice, type OptionsFactice } from '../plateforme/factice/creerClaudeFactice';
import { lirePhotoLot } from './photos';
import {
  CODE_FICHE_DEJA_ENREGISTREE,
  CODE_JOURNAL_DIFFERENT,
  creerDepotReception,
  schemaFicheReception,
  type DepotReception,
  type FicheReception,
} from './reception';

const PHOTO = { assetId: 'asset-fiche-1', largeur: 1414, hauteur: 2000, octets: 412345 };

async function monter(
  options: OptionsFactice = {},
  maintenant = new Date('2026-12-07T09:00:00Z'),
  sansAssets = false,
) {
  const claude = creerClaudeFactice(options);
  const db = (await claude.use('db'))!;
  const assets = (await claude.use('assets'))!;
  const horloge = { t: maintenant };
  const depot: DepotReception = creerDepotReception({
    db,
    assets: sansAssets ? null : assets,
    horloge: () => horloge.t,
  });
  return { claude, db, assets, depot, horloge };
}

describe('creer et lister', () => {
  it('photo : a_lire, saisie vide en origine propose, journal null', async () => {
    const { depot, claude } = await monter();
    const f = await depot.creer({ source: 'photo', photo: PHOTO });
    expect(f.statut).toBe('a_lire');
    expect(f.photo).toEqual(PHOTO);
    expect(f.saisie).toEqual({ textes: {}, origineNumero: 'propose', horsListe: [] });
    expect(f.journal).toBeNull();
    expect(f.id).toMatch(/^[0-9a-f]+$/);
    expect(claude.inspecter().docs[`reception/${f.id}`]).toBeDefined();
    expect(
      schemaFicheReception.safeParse(claude.inspecter().docs[`reception/${f.id}`]).success,
    ).toBe(true);
  });

  it('manuelle : a_valider, photo null même si une photo est passée', async () => {
    const { depot } = await monter();
    const f = await depot.creer({ source: 'manuelle', photo: PHOTO });
    expect(f.statut).toBe('a_valider');
    expect(f.photo).toBeNull();
  });

  it('lister relit les fiches et ignore sans exception un document invalide', async () => {
    const { depot, db } = await monter();
    const a = await depot.creer({ source: 'photo', photo: PHOTO });
    await db.doc('reception/casse').set({ schema: 1, id: 'casse' });
    await db.doc('reception/autre').set({ ...a, id: 'autre', statut: 'inconnu' });
    const { fiches, ignorees } = await depot.lister();
    expect(fiches.map((f) => f.id)).toEqual([a.id]);
    expect(ignorees).toBe(2);
  });

  it('lecture.champs est revalidé : un champ à confiance inconnue est ramené à à vérifier', async () => {
    const { depot } = await monter();
    const f = await depot.creer({ source: 'photo', photo: PHOTO });
    await depot.ecrire({
      ...f,
      statut: 'a_valider',
      lecture: {
        lueLe: '2026-12-07T09:00:00Z',
        niveau: 'default',
        mode: 'page',
        champs: { espece: { brut: 'Fictivia', valeur: 'Fictivia exempla', confiance: 'sur' } },
      },
    });
    const { fiches } = await depot.lister();
    expect(fiches[0]!.lecture?.champs.espece?.valeur).toBe('Fictivia exempla');
  });

  it('lister rejette (exception de la plateforme) sans être avalé silencieusement', async () => {
    const { depot } = await monter({
      pannes: { sur: (op) => (op === 'db.get' ? { code: 'unavailable' } : null) },
    });
    await expect(depot.lister()).rejects.toMatchObject({ code: 'unavailable' });
  });
});

describe('ecrire', () => {
  it('deux écritures de suite partent l’une après l’autre et majLe est mis à jour', async () => {
    const { depot, claude, horloge } = await monter();
    const f = await depot.creer({ source: 'manuelle', photo: null });
    horloge.t = new Date('2026-12-07T09:05:00Z');
    const p1 = depot.ecrire({ ...f, erreurLecture: 'premier' });
    const p2 = depot.ecrire({ ...f, erreurLecture: 'second' });
    await Promise.all([p1, p2]);
    const doc = claude.inspecter().docs[`reception/${f.id}`] as FicheReception;
    expect(doc.erreurLecture).toBe('second');
    expect(doc.majLe).toBe('2026-12-07T09:05:00.000Z');
    expect(claude.journal().filter((l) => l.startsWith('db.set reception/'))).toHaveLength(3);
  });

  it('une écriture en panne n’empêche pas la suivante', async () => {
    let n = 0;
    const { depot, claude } = await monter({
      pannes: {
        sur: (op, _n, c) => {
          if (op === 'db.set' && c?.startsWith('reception/')) {
            n += 1;
            return n === 2 ? { code: 'unavailable' } : null;
          }
          return null;
        },
      },
    });
    const f = await depot.creer({ source: 'manuelle', photo: null });
    const p1 = depot.ecrire({ ...f, erreurLecture: 'perdu' });
    const p2 = depot.ecrire({ ...f, erreurLecture: 'garde' });
    await expect(p1).rejects.toMatchObject({ code: 'unavailable' });
    await p2;
    expect((claude.inspecter().docs[`reception/${f.id}`] as FicheReception).erreurLecture).toBe(
      'garde',
    );
  });

  it('rejeter passe la fiche à rejetee', async () => {
    const { depot } = await monter();
    const f = await depot.creer({ source: 'photo', photo: PHOTO });
    await depot.rejeter(f.id);
    expect((await depot.lister()).fiches[0]!.statut).toBe('rejetee');
  });
});

describe('ecrire : garde du document « enregistrement » (D-04)', () => {
  const JOURNAL = {
    numeroRetenu: '264903',
    especeEcrite: 'Fictivia exempla',
    dateReceptionSerie: 46000,
    seqAvant: 3,
    debuteLe: '2026-12-07T09:00:00Z',
  };
  async function enEnregistrement() {
    const m = await monter();
    const f = await m.depot.creer({ source: 'manuelle', photo: null });
    const enCours: FicheReception = { ...f, statut: 'enregistrement', journal: JOURNAL };
    await m.depot.ecrire(enCours);
    const doc = () => m.claude.inspecter().docs[`reception/${f.id}`] as FicheReception;
    return { ...m, f, enCours, doc };
  }

  it.each(['a_valider', 'rejetee', 'a_lire'] as const)(
    'refuse d’écraser « enregistrement » par %s, document inchangé',
    async (statut) => {
      const { depot, f, doc } = await enEnregistrement();
      await expect(depot.ecrire({ ...f, statut, journal: null })).rejects.toMatchObject({
        code: 'fiche_en_enregistrement',
      });
      expect(doc().statut).toBe('enregistrement');
      expect(doc().journal).toEqual(JOURNAL);
    },
  );

  it('depuisEnregistrement : la remise à valider est écrite', async () => {
    const { depot, enCours, doc } = await enEnregistrement();
    await depot.ecrire(
      { ...enCours, statut: 'a_valider' },
      {
        depuisEnregistrement: true,
        journalAttendu: JOURNAL.debuteLe,
      },
    );
    expect(doc().statut).toBe('a_valider');
  });

  it('enregistree et enregistrement s’écrivent sans option', async () => {
    const { depot, enCours, doc } = await enEnregistrement();
    await depot.ecrire({ ...enCours, erreurLecture: 'x' });
    expect(doc().statut).toBe('enregistrement');
    await depot.ecrire({ ...enCours, statut: 'enregistree' });
    expect(doc().statut).toBe('enregistree');
  });

  it('un document a_valider ou absent s’écrit comme avant', async () => {
    const { depot } = await monter();
    const f = await depot.creer({ source: 'manuelle', photo: null });
    await depot.ecrire({ ...f, erreurLecture: 'ok' });
    await depot.ecrire({ ...f, id: 'neuf', erreurLecture: 'ok' });
    expect((await depot.lister()).fiches).toHaveLength(2);
  });

  it('rejeter refuse un document « enregistrement »', async () => {
    const { depot, f, doc } = await enEnregistrement();
    await expect(depot.rejeter(f.id)).rejects.toMatchObject({ code: 'fiche_en_enregistrement' });
    expect(doc().statut).toBe('enregistrement');
  });
});

describe('rattacherPhoto', () => {
  it('écrit photos/<segment> lu par lirePhotoLot', async () => {
    const { depot, db, claude } = await monter();
    await depot.rattacherPhoto('264903', 'a1', 'f1');
    expect(claude.inspecter().docs['photos/264903']).toEqual({
      assetId: 'a1',
      ficheId: 'f1',
      creeLe: '2026-12-07T09:00:00.000Z',
    });
    expect(await lirePhotoLot(db, '264903')).toEqual({ assetId: 'a1' });
  });
});

describe('niveau de lecture', () => {
  it('absent ou illisible vaut default', async () => {
    const { depot, db } = await monter();
    expect(await depot.lireNiveau()).toBe('default');
    await db.doc('app/reglages-lecture').set({ niveau: 'enorme' });
    expect(await depot.lireNiveau()).toBe('default');
  });

  it('complex est écrit dans app/reglages-lecture sans toucher app/preferences', async () => {
    const { depot, db, claude } = await monter();
    await db.doc('app/preferences').set({ theme: 'sombre' });
    await depot.ecrireNiveau('complex');
    expect(await depot.lireNiveau()).toBe('complex');
    expect(claude.inspecter().docs['app/preferences']).toEqual({ theme: 'sombre' });
  });

  it('une panne de lecture rend default', async () => {
    const { depot } = await monter({
      pannes: { sur: (op) => (op === 'db.get' ? { code: 'unavailable' } : null) },
    });
    expect(await depot.lireNiveau()).toBe('default');
  });
});

describe('menage', () => {
  const JOUR = 86_400_000;

  async function fichesAgees() {
    const m = await monter();
    const { depot, assets, horloge, claude } = m;
    const maintenant = new Date('2026-12-07T09:00:00Z');
    const upload = async () =>
      (await assets.upload(new Blob(['x'], { type: 'text/plain' }), { type: 'text/plain' })).id;
    const creerA = async (statut: FicheReception['statut'], jours: number) => {
      const photoId = await upload();
      const f = await depot.creer({
        source: 'photo',
        photo: { ...PHOTO, assetId: photoId },
      });
      horloge.t = new Date(maintenant.getTime() - jours * JOUR);
      await depot.ecrire({ ...f, statut });
      return { id: f.id, photoId };
    };
    const vieilleEnreg = await creerA('enregistree', 31);
    const recenteEnreg = await creerA('enregistree', 29);
    const vieilleRejet = await creerA('rejetee', 8);
    const recenteRejet = await creerA('rejetee', 6);
    const vieilleALire = await creerA('a_lire', 90);
    const vieilleValider = await creerA('a_valider', 90);
    const vieilleEnCours = await creerA('enregistrement', 90);
    horloge.t = maintenant;
    return {
      ...m,
      maintenant,
      vieilleEnreg,
      recenteEnreg,
      vieilleRejet,
      recenteRejet,
      autres: [vieilleALire, vieilleValider, vieilleEnCours],
      claude,
    };
  }

  it('supprime enregistrées > 30 j (asset gardé) et rejetées > 7 j (asset supprimé)', async () => {
    const x = await fichesAgees();
    const n = await x.depot.menage(x.maintenant);
    expect(n).toBe(2);
    const docs = x.claude.inspecter().docs;
    expect(docs[`reception/${x.vieilleEnreg.id}`]).toBeUndefined();
    expect(docs[`reception/${x.vieilleRejet.id}`]).toBeUndefined();
    expect(docs[`reception/${x.recenteEnreg.id}`]).toBeDefined();
    expect(docs[`reception/${x.recenteRejet.id}`]).toBeDefined();
    const ids = x.claude.inspecter().assets.map((a) => a.id);
    expect(ids).toContain(x.vieilleEnreg.photoId);
    expect(ids).not.toContain(x.vieilleRejet.photoId);
    expect(ids).toContain(x.recenteRejet.photoId);
  });

  it('ne touche jamais a_lire, a_valider ni enregistrement', async () => {
    const x = await fichesAgees();
    await x.depot.menage(x.maintenant);
    for (const a of x.autres) {
      expect(x.claude.inspecter().docs[`reception/${a.id}`]).toBeDefined();
      expect(x.claude.inspecter().assets.map((s) => s.id)).toContain(a.photoId);
    }
  });

  it('asset déjà supprimé (deleted false) est un succès', async () => {
    const x = await fichesAgees();
    await x.assets.delete(x.vieilleRejet.photoId);
    expect(await x.depot.menage(x.maintenant)).toBe(2);
  });

  it('une panne sur assets.delete n’interrompt pas le reste', async () => {
    const m = await monter({
      pannes: { sur: (op) => (op === 'assets.delete' ? { code: 'unavailable' } : null) },
    });
    const maintenant = new Date('2026-12-07T09:00:00Z');
    const f1 = await m.depot.creer({ source: 'photo', photo: PHOTO });
    const f2 = await m.depot.creer({ source: 'photo', photo: PHOTO });
    m.horloge.t = new Date(maintenant.getTime() - 40 * JOUR);
    await m.depot.ecrire({ ...f1, statut: 'rejetee' });
    await m.depot.ecrire({ ...f2, statut: 'enregistree' });
    const n = await m.depot.menage(maintenant);
    expect(n).toBe(1);
    expect(m.claude.inspecter().docs[`reception/${f1.id}`]).toBeDefined();
    expect(m.claude.inspecter().docs[`reception/${f2.id}`]).toBeUndefined();
  });

  it('assets null : aucune suppression d’asset, la fiche rejetée part', async () => {
    const m = await monter({}, undefined, true);
    const f = await m.depot.creer({ source: 'photo', photo: PHOTO });
    m.horloge.t = new Date('2026-11-01T00:00:00Z');
    await m.depot.ecrire({ ...f, statut: 'rejetee' });
    expect(await m.depot.menage(new Date('2026-12-07T09:00:00Z'))).toBe(1);
    expect(m.claude.journal().some((l) => l.startsWith('assets.delete'))).toBe(false);
  });

  it('une panne sur lister rend 0 sans exception', async () => {
    const { depot } = await monter({
      pannes: { sur: (op) => (op === 'db.get' ? { code: 'unavailable' } : null) },
    });
    expect(await depot.menage(new Date())).toBe(0);
  });
});

describe('ecrire : fiche enregistrée jamais réécrite (04.3 D-01, D-03)', () => {
  const JOURNAL = {
    numeroRetenu: '264903',
    especeEcrite: 'Fictivia exempla',
    dateReceptionSerie: 46000,
    seqAvant: 3,
    debuteLe: '2026-12-07T09:00:00Z',
  };
  const RESULTAT = {
    numeroLot: '264903',
    ligne: 2,
    seqBase: 4,
    enregistreLe: '2026-12-07T09:01:00Z',
    photoAttachee: true,
  };
  async function enregistree() {
    const m = await monter();
    const f = await m.depot.creer({ source: 'manuelle', photo: null });
    const finale: FicheReception = {
      ...f,
      statut: 'enregistree',
      journal: JOURNAL,
      resultat: RESULTAT,
    };
    await m.depot.ecrire(finale);
    const doc = () => m.claude.inspecter().docs[`reception/${f.id}`] as FicheReception;
    return { ...m, f, finale, doc };
  }

  it.each(['a_lire', 'a_valider', 'rejetee', 'enregistrement'] as const)(
    'refuse d’écraser « enregistree » par %s, document intact et porté par l’erreur',
    async (statut) => {
      const { depot, f, doc } = await enregistree();
      const avant = doc();
      const e = await depot
        .ecrire({ ...f, statut, journal: statut === 'enregistrement' ? JOURNAL : null })
        .catch((x: unknown) => x as { code: string; document: FicheReception | null });
      expect(e).toMatchObject({ code: 'fiche_deja_enregistree' });
      expect((e as { document: FicheReception }).document.statut).toBe('enregistree');
      expect((e as { document: FicheReception }).document.resultat).toEqual(RESULTAT);
      expect(doc()).toEqual(avant);
    },
  );

  it('rejeter refuse aussi un document « enregistree »', async () => {
    const { depot, f, doc } = await enregistree();
    await expect(depot.rejeter(f.id)).rejects.toMatchObject({ code: 'fiche_deja_enregistree' });
    expect(doc().statut).toBe('enregistree');
  });

  it('« enregistree » au même journal passe, à un autre journal est refusée', async () => {
    const { depot, finale, doc } = await enregistree();
    await depot.ecrire({ ...finale, erreurLecture: 'x' });
    expect(doc().erreurLecture).toBe('x');
    await expect(
      depot.ecrire({ ...finale, journal: { ...JOURNAL, debuteLe: '2026-12-08T09:00:00Z' } }),
    ).rejects.toMatchObject({ code: 'fiche_deja_enregistree' });
  });

  async function enEnregistrement() {
    const m = await monter();
    const f = await m.depot.creer({ source: 'manuelle', photo: null });
    const enCours: FicheReception = { ...f, statut: 'enregistrement', journal: JOURNAL };
    await m.depot.ecrire(enCours);
    const doc = () => m.claude.inspecter().docs[`reception/${f.id}`] as FicheReception;
    return { ...m, f, enCours, doc };
  }

  it('remise avec le journal du document : écrite', async () => {
    const { depot, enCours, doc } = await enEnregistrement();
    await depot.ecrire(
      { ...enCours, statut: 'a_valider' },
      { depuisEnregistrement: true, journalAttendu: JOURNAL.debuteLe },
    );
    expect(doc().statut).toBe('a_valider');
  });

  it('remise sur un autre journal : journal_different, document inchangé et porté', async () => {
    const { depot, enCours, doc } = await enEnregistrement();
    const e = await depot
      .ecrire(
        { ...enCours, statut: 'a_valider' },
        { depuisEnregistrement: true, journalAttendu: '2026-01-01T00:00:00.000Z' },
      )
      .catch((x: unknown) => x as { code: string; document: FicheReception | null });
    expect(e).toMatchObject({ code: 'journal_different' });
    expect((e as { document: FicheReception }).document.statut).toBe('enregistrement');
    expect(doc().statut).toBe('enregistrement');
  });

  it('remise sur un document « enregistree » ou absent : journal_different', async () => {
    const a = await enregistree();
    await expect(
      a.depot.ecrire(
        { ...a.finale, statut: 'a_valider' },
        { depuisEnregistrement: true, journalAttendu: JOURNAL.debuteLe },
      ),
    ).rejects.toMatchObject({ code: 'journal_different' });
    expect(a.doc().statut).toBe('enregistree');
    const m = await monter();
    const f = await m.depot.creer({ source: 'manuelle', photo: null });
    const e = await m.depot
      .ecrire(
        { ...f, id: 'absent', statut: 'a_valider' },
        { depuisEnregistrement: true, journalAttendu: null },
      )
      .catch((x: unknown) => x as { code: string; document: FicheReception | null });
    expect(e).toMatchObject({ code: 'journal_different', document: null });
  });

  it('journalAttendu null sur un document « enregistrement » sans journal : écrit', async () => {
    const m = await monter();
    const f = await m.depot.creer({ source: 'manuelle', photo: null });
    await m.depot.ecrire({ ...f, statut: 'enregistrement', journal: null });
    await m.depot.ecrire(
      { ...f, statut: 'a_valider' },
      { depuisEnregistrement: true, journalAttendu: null },
    );
    expect((m.claude.inspecter().docs[`reception/${f.id}`] as FicheReception).statut).toBe(
      'a_valider',
    );
  });
});

describe('lireHorsCache (04.3 D-02)', () => {
  it('nominal : rend la fiche ; absent : null', async () => {
    const { depot } = await monter();
    const f = await depot.creer({ source: 'manuelle', photo: null });
    expect((await depot.lireHorsCache(f.id))?.id).toBe(f.id);
    expect(await depot.lireHorsCache('absent')).toBeNull();
  });

  it('fromCache : injoignable', async () => {
    const { depot } = await monter({ fromCache: (c) => c.startsWith('reception/') });
    await expect(depot.lireHorsCache('x')).rejects.toMatchObject({ code: 'injoignable' });
  });

  it('hasPendingWrites : injoignable', async () => {
    const { depot } = await monter({ hasPendingWrites: (c) => c.startsWith('reception/') });
    await expect(depot.lireHorsCache('x')).rejects.toMatchObject({ code: 'injoignable' });
  });

  it('document invalide : injoignable', async () => {
    const { depot, db } = await monter();
    await db.doc('reception/casse').set({ schema: 1, id: 'casse' });
    await expect(depot.lireHorsCache('casse')).rejects.toMatchObject({ code: 'injoignable' });
  });
});

describe('reception.ecrire : remise à valider après un retour de version (04.5 C2)', () => {
  const JOURNAL = {
    numeroRetenu: '264903',
    especeEcrite: 'Fictivia exempla',
    dateReceptionSerie: 46000,
    seqAvant: 3,
    debuteLe: '2026-12-07T09:00:00Z',
  };
  const RESULTAT = {
    numeroLot: '264903',
    ligne: 2,
    seqBase: 4,
    enregistreLe: '2026-12-07T09:01:00Z',
    photoAttachee: true,
  };
  async function stockee(statut: FicheReception['statut'], journal = JOURNAL) {
    const m = await monter();
    const f = await m.depot.creer({ source: 'manuelle', photo: null });
    const fiche: FicheReception = {
      ...f,
      statut,
      journal,
      resultat: statut === 'enregistree' ? RESULTAT : null,
    };
    await m.depot.ecrire(fiche);
    const doc = () => m.claude.inspecter().docs[`reception/${f.id}`] as FicheReception;
    const remise: FicheReception = { ...fiche, statut: 'a_valider', resultat: null };
    return { ...m, fiche, remise, doc };
  }
  const echec = (p: Promise<void>) =>
    p.then(
      () => null,
      (x: unknown) => x as { code: string; document: FicheReception | null },
    );

  it('document « enregistree » au même journal : remis à valider', async () => {
    const { depot, remise, doc } = await stockee('enregistree');
    await depot.ecrire(remise, { depuisEnregistree: true, journalAttendu: JOURNAL.debuteLe });
    expect(doc().statut).toBe('a_valider');
    expect(doc().resultat).toBeNull();
  });

  it('document « enregistree » à un autre journal : journal_different, document porté, rien écrit', async () => {
    const autre = { ...JOURNAL, debuteLe: '2026-12-08T09:00:00Z' };
    const { depot, remise, doc } = await stockee('enregistree', autre);
    const avant = doc();
    const e = await echec(
      depot.ecrire(
        { ...remise, journal: JOURNAL },
        { depuisEnregistree: true, journalAttendu: JOURNAL.debuteLe },
      ),
    );
    expect(e).toMatchObject({ code: CODE_JOURNAL_DIFFERENT });
    expect(e?.document?.statut).toBe('enregistree');
    expect(e?.document?.journal?.debuteLe).toBe(autre.debuteLe);
    expect(doc()).toEqual(avant);
  });

  it.each(['a_valider', 'enregistrement'] as const)(
    'document « %s » : journal_different',
    async (statut) => {
      const { depot, remise, doc } = await stockee(statut);
      const avant = doc();
      const e = await echec(
        depot.ecrire(remise, { depuisEnregistree: true, journalAttendu: JOURNAL.debuteLe }),
      );
      expect(e).toMatchObject({ code: CODE_JOURNAL_DIFFERENT });
      expect(doc()).toEqual(avant);
    },
  );

  it.each(['a_lire', 'rejetee', 'enregistrement', 'enregistree'] as const)(
    'fiche écrite en « %s » avec l’option : journal_different',
    async (statut) => {
      const { depot, remise, doc } = await stockee('enregistree');
      const avant = doc();
      const e = await echec(
        depot.ecrire(
          { ...remise, statut },
          { depuisEnregistree: true, journalAttendu: JOURNAL.debuteLe },
        ),
      );
      expect(e).toMatchObject({ code: CODE_JOURNAL_DIFFERENT });
      expect(doc()).toEqual(avant);
    },
  );

  it('écriture ordinaire « a_valider » sur « enregistree » : toujours refusée (DS-01)', async () => {
    const { depot, remise, doc } = await stockee('enregistree');
    const e = await echec(depot.ecrire(remise));
    expect(e).toMatchObject({ code: CODE_FICHE_DEJA_ENREGISTREE });
    expect(doc().statut).toBe('enregistree');
  });
});

describe('schéma de fiche stockée : compatibilité cycle 1 et format 2', () => {
  const base = {
    schema: 1,
    id: 'fiche-1',
    statut: 'a_valider',
    source: 'manuelle',
    creeLe: '2026-12-07T09:00:00Z',
    majLe: '2026-12-07T09:00:00Z',
    photo: null,
    lecture: null,
    erreurLecture: null,
    resultat: null,
  };
  const journal = {
    numeroRetenu: '264902',
    especeEcrite: 'Fictivia exempla',
    dateReceptionSerie: 46000,
    seqAvant: 3,
    debuteLe: '2026-12-07T09:00:00Z',
  };

  it('une fiche du cycle 1 (horsListe lieu, journal sans identifiant) se relit', () => {
    const doc = {
      ...base,
      statut: 'enregistrement',
      saisie: { textes: {}, origineNumero: 'propose', horsListe: ['lieu'] },
      journal,
    };
    expect(schemaFicheReception.safeParse(doc).success).toBe(true);
  });

  it('une fiche du format 2 (commune, site, lieu de stockage, identifiant) se relit', () => {
    const doc = {
      ...base,
      statut: 'enregistrement',
      saisie: {
        textes: {},
        origineNumero: 'propose',
        horsListe: ['commune', 'site', 'lieuStockage'],
      },
      journal: { ...journal, identifiant: 'EXA-264902' },
    };
    const r = schemaFicheReception.safeParse(doc);
    expect(r.success).toBe(true);
  });

  it('un identifiant vide dans le journal est refusé', () => {
    const doc = {
      ...base,
      statut: 'enregistrement',
      saisie: { textes: {}, origineNumero: 'propose', horsListe: [] },
      journal: { ...journal, identifiant: '' },
    };
    expect(schemaFicheReception.safeParse(doc).success).toBe(false);
  });

  it('un journal 07.2 avec ses valeurs TabStock se relit', () => {
    const doc = {
      ...base,
      statut: 'enregistrement',
      saisie: { textes: {}, origineNumero: 'propose', horsListe: [] },
      journal: {
        ...journal,
        identifiant: 'EXA-264902',
        valeursStock: {
          Identifiant: { type: 'texte', valeur: 'EXA-264902' },
          'Masse triée (g)': { type: 'nombre', valeur: 900 },
          'Date de réception': { type: 'date', serie: 46000 },
        },
      },
    };
    expect(schemaFicheReception.safeParse(doc).success).toBe(true);
  });

  it('une valeur de journal d’un type inconnu est refusée', () => {
    const doc = {
      ...base,
      statut: 'enregistrement',
      saisie: { textes: {}, origineNumero: 'propose', horsListe: [] },
      journal: {
        ...journal,
        identifiant: 'EXA-264902',
        valeursStock: { Identifiant: { type: 'booleen', valeur: true } },
      },
    };
    expect(schemaFicheReception.safeParse(doc).success).toBe(false);
  });
});

describe('lireRattachementPhoto (07.4 D-02)', () => {
  it('absent : null', async () => {
    const { depot } = await monter();
    expect(await depot.lireRattachementPhoto('GTA-264901')).toBeNull();
  });

  it('après rattacherPhoto : { ficheId }', async () => {
    const { depot } = await monter();
    await depot.rattacherPhoto('GTA-264901', 'a1', 'f1');
    expect(await depot.lireRattachementPhoto('GTA-264901')).toEqual({ ficheId: 'f1' });
  });

  it('clé à encoder : même segment que l’écriture', async () => {
    const { depot } = await monter();
    await depot.rattacherPhoto('GTA 264901', 'a1', 'f2');
    expect(await depot.lireRattachementPhoto('GTA 264901')).toEqual({ ficheId: 'f2' });
  });

  it('document antérieur sans ficheId : {}', async () => {
    const { depot, db } = await monter();
    await db.doc('photos/264903').set({ assetId: 'a1', creeLe: '2026-01-01T00:00:00.000Z' });
    expect(await depot.lireRattachementPhoto('264903')).toEqual({});
  });

  it('fromCache : injoignable', async () => {
    const { depot } = await monter({ fromCache: (c) => c.startsWith('photos/') });
    await expect(depot.lireRattachementPhoto('GTA-264901')).rejects.toMatchObject({
      code: 'injoignable',
    });
  });

  it('hasPendingWrites : injoignable', async () => {
    const { depot } = await monter({ hasPendingWrites: (c) => c.startsWith('photos/') });
    await expect(depot.lireRattachementPhoto('GTA-264901')).rejects.toMatchObject({
      code: 'injoignable',
    });
  });

  it('panne de db : rejet', async () => {
    const { depot } = await monter({
      pannes: { sur: (op) => (op === 'db.get' ? { code: 'unavailable' } : null) },
    });
    await expect(depot.lireRattachementPhoto('GTA-264901')).rejects.toBeDefined();
  });
});
