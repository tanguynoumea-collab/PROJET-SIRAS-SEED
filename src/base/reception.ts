// File de réception persistante : un document `reception/<id>` par fiche, réglage du niveau de
// lecture, rattachement de la photo au lot, ménage. Aucune image dans db (3 à 6 Kio par fiche).
// 04.3 D-01 : une fiche « enregistree » n'est jamais réécrite par une écriture ordinaire, quel que
// soit l'appareil ; D-03 : la remise à valider ne touche qu'un document portant son propre journal.
// 04.5 D-02 : depuisEnregistree remet à valider une fiche enregistrée, sous garde de son journal.
import { z } from 'zod';
import { segmentLot } from '../domaine/base/segmentLot';
import type { ValeurCellule } from '../domaine/modele/types';
import { CHAMPS_SAISIE, type SaisieFiche } from '../domaine/controles/types';
import { schemaLecture, type ChampsLus } from '../domaine/fiche-papier/schemaLecture';
import type { Plateforme } from '../plateforme/types';
import { ErreurDepot } from './erreurs';

export const STATUTS_FICHE = [
  'a_lire',
  'a_valider',
  'enregistrement',
  'enregistree',
  'rejetee',
] as const;
export type StatutFiche = (typeof STATUTS_FICHE)[number];

export const DUREE_GARDE_ENREGISTREE_JOURS = 30;
export const DUREE_GARDE_REJETEE_JOURS = 7;
/** Code de l'erreur levée quand une écriture ordinaire viserait un document « enregistrement » (D-04). */
export const CODE_FICHE_EN_ENREGISTREMENT = 'fiche_en_enregistrement';
const erreurFicheEnEnregistrement = (): Error =>
  Object.assign(
    new Error('Cette fiche est en cours d’enregistrement : elle ne peut pas être modifiée.'),
    {
      code: CODE_FICHE_EN_ENREGISTREMENT,
    },
  );
/** Code de l'erreur levée quand une écriture ordinaire viserait un document « enregistree » (04.3 D-01). */
export const CODE_FICHE_DEJA_ENREGISTREE = 'fiche_deja_enregistree';
/** Code de l'erreur levée quand la remise à valider ne trouve pas son propre journal (04.3 D-03). */
export const CODE_JOURNAL_DIFFERENT = 'journal_different';

/** Erreur portant le document réellement stocké (null : absent ou illisible). */
export interface ErreurFicheStockee extends Error {
  code: string;
  document: FicheReception | null;
}

const erreurFicheDejaEnregistree = (document: FicheReception | null): ErreurFicheStockee =>
  Object.assign(
    new Error('Cette fiche a déjà été enregistrée : elle ne peut plus être modifiée.'),
    { code: CODE_FICHE_DEJA_ENREGISTREE, document },
  );
const erreurJournalDifferent = (document: FicheReception | null): ErreurFicheStockee =>
  Object.assign(new Error('Cette fiche a été reprise ailleurs : elle n’a pas été modifiée.'), {
    code: CODE_JOURNAL_DIFFERENT,
    document,
  });
const JOUR_MS = 86_400_000;

/**
 * depuisEnregistrement : écriture depuis « enregistrement », exige que le document stocké porte ce
 * journal (debuteLe). depuisEnregistree : remise « a_valider » d'un document « enregistree » au même
 * journal, après un retour de version (04.5 D-02).
 */
export type OptionsEcriture =
  | { depuisEnregistrement: true; journalAttendu: string | null }
  | { depuisEnregistree: true; journalAttendu: string };

export interface PhotoFiche {
  assetId: string;
  largeur: number;
  hauteur: number;
  octets: number;
}

export interface FicheReception {
  schema: 1;
  id: string;
  statut: StatutFiche;
  source: 'photo' | 'manuelle';
  creeLe: string;
  majLe: string;
  photo: PhotoFiche | null;
  lecture: {
    lueLe: string;
    niveau: 'default' | 'complex';
    mode: 'bandeaux' | 'page';
    champs: ChampsLus;
  } | null;
  /** Code de la dernière issue non nominale. */
  erreurLecture: string | null;
  saisie: SaisieFiche;
  /** Journal d'intention, écrit avec le statut 'enregistrement' AVANT l'upload. */
  journal: {
    /** Numéro final tel qu'écrit en colonne B. */
    numeroRetenu: string;
    /** Valeur exacte écrite en colonne D (nom de liste ou texte libre). */
    especeEcrite: string;
    /** Série Excel écrite en colonne E. */
    dateReceptionSerie: number;
    /** base.seq au moment de l'écriture. */
    seqAvant: number;
    debuteLe: string;
    /** Identifiant du lot écrit (format 2) ; absent des fiches du cycle 1. */
    identifiant?: string;
    /** Valeurs TabStock contrôlées, telles qu'elles vont être écrites (07.2 D-02) ; absent des journaux antérieurs. */
    valeursStock?: Readonly<Record<string, ValeurCellule>>;
  } | null;
  resultat: {
    numeroLot: string;
    ligne: number;
    seqBase: number;
    enregistreLe: string;
    photoAttachee: boolean;
  } | null;
}

const schemaPhoto = z.strictObject({
  assetId: z.string().min(1),
  largeur: z.number().int().nonnegative(),
  hauteur: z.number().int().nonnegative(),
  octets: z.number().int().nonnegative(),
});

const schemaSaisie = z.strictObject({
  textes: z.partialRecord(z.enum(CHAMPS_SAISIE), z.string()),
  origineNumero: z.enum(['lu', 'propose', 'saisi']),
  horsListe: z.array(
    z.enum(['espece', 'lieu', 'client', 'collecteur', 'commune', 'site', 'lieuStockage']),
  ),
});

const schemaValeurCellule = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('texte'), valeur: z.string() }),
  z.strictObject({ type: z.literal('nombre'), valeur: z.number() }),
  z.strictObject({ type: z.literal('date'), serie: z.number() }),
]);

export const schemaFicheReception = z.strictObject({
  schema: z.literal(1),
  id: z.string().min(1),
  statut: z.enum(STATUTS_FICHE),
  source: z.enum(['photo', 'manuelle']),
  creeLe: z.string().min(1),
  majLe: z.string().min(1),
  photo: schemaPhoto.nullable(),
  lecture: z
    .strictObject({
      lueLe: z.string().min(1),
      niveau: z.enum(['default', 'complex']),
      mode: z.enum(['bandeaux', 'page']),
      champs: schemaLecture.shape.champs,
    })
    .nullable(),
  erreurLecture: z.string().nullable(),
  saisie: schemaSaisie,
  journal: z
    .strictObject({
      numeroRetenu: z.string().min(1),
      especeEcrite: z.string(),
      dateReceptionSerie: z.number(),
      seqAvant: z.number().int().nonnegative(),
      debuteLe: z.string().min(1),
      identifiant: z.string().min(1).optional(),
      valeursStock: z.record(z.string().min(1), schemaValeurCellule).optional(),
    })
    .nullable(),
  resultat: z
    .strictObject({
      numeroLot: z.string().min(1),
      ligne: z.number().int().positive(),
      seqBase: z.number().int().nonnegative(),
      enregistreLe: z.string().min(1),
      photoAttachee: z.boolean(),
    })
    .nullable(),
}) as unknown as z.ZodType<FicheReception>;

const schemaNiveau = z.strictObject({ niveau: z.enum(['default', 'complex']) });

export interface DepotReception {
  lister(): Promise<{ fiches: FicheReception[]; ignorees: number }>;
  creer(f: { source: 'photo' | 'manuelle'; photo: PhotoFiche | null }): Promise<FicheReception>;
  /**
   * set complet, chaîné par document ; majLe est mis à jour. Une écriture ordinaire ne remplace jamais
   * un document « enregistree » (D-01) ; depuisEnregistrement exige un document « enregistrement » au
   * même journal (D-03).
   */
  ecrire(f: FicheReception, opts?: OptionsEcriture): Promise<void>;
  /** Lecture confirmée (ni cache ni écriture en attente) ; sinon ErreurDepot « injoignable » (D-02). */
  lireHorsCache(id: string): Promise<FicheReception | null>;
  rejeter(id: string): Promise<void>;
  /** Enregistrées > 30 j (asset gardé), rejetées > 7 j (asset supprimé). Retourne le nombre de fiches supprimées. */
  menage(maintenant: Date): Promise<number>;
  /** `cle` = identifiant du lot pour le format 2. */
  rattacherPhoto(cle: string, assetId: string, ficheId: string): Promise<void>;
  /**
   * 07.4 D-02 : document photos/<segmentLot(cle)>, même clé que rattacherPhoto, lu hors cache.
   * null : aucun document ; {} : document sans ficheId (antérieur) ; { ficheId } sinon.
   * Cache, écriture en attente ou panne : rejet (ErreurDepot « injoignable » ou erreur de db).
   */
  lireRattachementPhoto(cle: string): Promise<{ ficheId?: string } | null>;
  lireNiveau(): Promise<'default' | 'complex'>;
  ecrireNiveau(n: 'default' | 'complex'): Promise<void>;
}

export function creerDepotReception(deps: {
  db: NonNullable<Plateforme['db']>;
  assets: NonNullable<Plateforme['assets']> | null;
  horloge: () => Date;
}): DepotReception {
  const { db, assets, horloge } = deps;
  // Une écriture à la fois par document : chaque set attend le précédent (réussi ou non).
  const chaines = new Map<string, Promise<unknown>>();

  function enChaine<T>(id: string, travail: () => Promise<T>): Promise<T> {
    const precedent = chaines.get(id) ?? Promise.resolve();
    const suite = precedent.then(travail, travail);
    const queue = suite.catch(() => undefined);
    chaines.set(id, queue);
    void queue.then(() => {
      if (chaines.get(id) === queue) chaines.delete(id);
    });
    return suite;
  }

  const chemin = (id: string): string => `reception/${id}`;

  // depuisEnregistrement : seules la remise à valider après un échec certain et la reprise
  // peuvent quitter « enregistrement », et seulement si le document porte leur journal (D-03).
  async function ecrire(f: FicheReception, opts?: OptionsEcriture): Promise<void> {
    const document: FicheReception = { ...f, majLe: horloge().toISOString() };
    await enChaine(f.id, async () => {
      const snap = await db.doc(chemin(f.id)).get();
      const brut = snap.exists ? snap.data() : undefined;
      const stocke =
        brut === undefined ? null : (schemaFicheReception.safeParse(brut).data ?? null);
      const statutStocke = (brut as { statut?: unknown } | undefined)?.statut;
      const journalStocke =
        (brut as { journal?: { debuteLe?: unknown } | null } | undefined)?.journal?.debuteLe ??
        null;
      if (opts !== undefined && 'depuisEnregistree' in opts) {
        // 04.5 D-02 : seul le réexamen après un retour de version remet à valider une fiche
        // enregistrée, et seulement si le document porte son journal.
        if (!(
          statutStocke === 'enregistree' &&
          journalStocke === opts.journalAttendu &&
          f.statut === 'a_valider'
        )) {
          throw erreurJournalDifferent(stocke);
        }
      } else if (opts !== undefined && 'depuisEnregistrement' in opts) {
        if (!(statutStocke === 'enregistrement' && journalStocke === opts.journalAttendu)) {
          throw erreurJournalDifferent(stocke);
        }
      } else if (
        statutStocke === 'enregistrement' &&
        (f.statut === 'a_lire' || f.statut === 'a_valider' || f.statut === 'rejetee')
      ) {
        throw erreurFicheEnEnregistrement();
      } else if (statutStocke === 'enregistree') {
        const memeJournal =
          f.statut === 'enregistree' &&
          f.journal !== null &&
          stocke?.journal?.debuteLe === f.journal.debuteLe;
        if (!memeJournal) throw erreurFicheDejaEnregistree(stocke);
      }
      await db.doc(chemin(f.id)).set(document as unknown as Record<string, unknown>);
    });
  }

  async function lireFiche(id: string): Promise<FicheReception | null> {
    const snap = await db.doc(chemin(id)).get();
    if (!snap.exists) return null;
    const analyse = schemaFicheReception.safeParse(snap.data());
    return analyse.success ? analyse.data : null;
  }

  return {
    // D-02 (04.3) : lecture confirmée exigée, comme le pointeur en 04.2 D-01.
    async lireHorsCache(id) {
      const snap = await db.doc(chemin(id)).get();
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) {
        throw new ErreurDepot('injoignable');
      }
      if (!snap.exists) return null;
      const analyse = schemaFicheReception.safeParse(snap.data());
      if (!analyse.success) throw new ErreurDepot('injoignable');
      return analyse.data;
    },

    async lister() {
      const snap = await db.collection('reception').get();
      const fiches: FicheReception[] = [];
      let ignorees = 0;
      for (const d of snap.docs) {
        const analyse = schemaFicheReception.safeParse(d.data());
        if (analyse.success) fiches.push(analyse.data);
        else ignorees += 1;
      }
      return { fiches, ignorees };
    },

    async creer({ source, photo }) {
      const maintenant = horloge().toISOString();
      const fiche: FicheReception = {
        schema: 1,
        id: db.collection('reception').doc().id,
        statut: source === 'photo' ? 'a_lire' : 'a_valider',
        source,
        creeLe: maintenant,
        majLe: maintenant,
        photo: source === 'photo' ? photo : null,
        lecture: null,
        erreurLecture: null,
        saisie: { textes: {}, origineNumero: 'propose', horsListe: [] },
        journal: null,
        resultat: null,
      };
      await ecrire(fiche);
      return fiche;
    },

    ecrire,

    async rejeter(id) {
      const fiche = await lireFiche(id);
      if (fiche === null) return;
      await ecrire({ ...fiche, statut: 'rejetee' });
    },

    async menage(maintenant) {
      let supprimees = 0;
      let fiches: FicheReception[];
      try {
        fiches = (await this.lister()).fiches;
      } catch {
        return 0;
      }
      for (const f of fiches) {
        const age = maintenant.getTime() - new Date(f.majLe).getTime();
        const perimee =
          (f.statut === 'enregistree' && age > DUREE_GARDE_ENREGISTREE_JOURS * JOUR_MS) ||
          (f.statut === 'rejetee' && age > DUREE_GARDE_REJETEE_JOURS * JOUR_MS);
        if (!perimee) continue;
        try {
          if (f.statut === 'rejetee' && f.photo !== null && assets !== null) {
            await assets.delete(f.photo.assetId);
          }
          await enChaine(f.id, () => db.doc(chemin(f.id)).delete());
          supprimees += 1;
        } catch {
          // au mieux : la fiche sera reprise au prochain démarrage
        }
      }
      return supprimees;
    },

    async lireRattachementPhoto(cle) {
      const snap = await db.doc('photos/' + segmentLot(cle)).get();
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) {
        throw new ErreurDepot('injoignable');
      }
      if (!snap.exists) return null;
      const ficheId = (snap.data() as { ficheId?: unknown } | undefined)?.ficheId;
      return typeof ficheId === 'string' && ficheId.length > 0 ? { ficheId } : {};
    },

    async rattacherPhoto(cle, assetId, ficheId) {
      await db
        .doc('photos/' + segmentLot(cle))
        .set({ assetId, ficheId, creeLe: horloge().toISOString() });
    },

    async lireNiveau() {
      try {
        const snap = await db.doc('app/reglages-lecture').get();
        if (!snap.exists) return 'default';
        const analyse = schemaNiveau.safeParse(snap.data());
        return analyse.success ? analyse.data.niveau : 'default';
      } catch {
        return 'default';
      }
    },

    async ecrireNiveau(n) {
      await db.doc('app/reglages-lecture').set({ niveau: n });
    },
  };
}
