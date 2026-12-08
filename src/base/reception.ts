// File de réception persistante : un document `reception/<id>` par fiche, réglage du niveau de
// lecture, rattachement de la photo au lot, ménage. Aucune image dans db (3 à 6 Kio par fiche).
import { z } from 'zod';
import { segmentLot } from '../domaine/base/segmentLot';
import { CHAMPS_SAISIE, type SaisieFiche } from '../domaine/controles/types';
import { schemaLecture, type ChampsLus } from '../domaine/fiche-papier/schemaLecture';
import type { Plateforme } from '../plateforme/types';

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
const JOUR_MS = 86_400_000;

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
  horsListe: z.array(z.enum(['espece', 'lieu', 'client', 'collecteur'])),
});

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
  /** set complet, chaîné par document ; majLe est mis à jour. */
  ecrire(f: FicheReception, opts?: { depuisEnregistrement?: boolean }): Promise<void>;
  rejeter(id: string): Promise<void>;
  /** Enregistrées > 30 j (asset gardé), rejetées > 7 j (asset supprimé). Retourne le nombre de fiches supprimées. */
  menage(maintenant: Date): Promise<number>;
  rattacherPhoto(numeroLot: string, assetId: string, ficheId: string): Promise<void>;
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
  // peuvent quitter « enregistrement ».
  async function ecrire(
    f: FicheReception,
    opts?: { depuisEnregistrement?: boolean },
  ): Promise<void> {
    const document: FicheReception = { ...f, majLe: horloge().toISOString() };
    const garde =
      (f.statut === 'a_lire' || f.statut === 'a_valider' || f.statut === 'rejetee') &&
      opts?.depuisEnregistrement !== true;
    await enChaine(f.id, async () => {
      if (garde) {
        const snap = await db.doc(chemin(f.id)).get();
        if (
          snap.exists &&
          (snap.data() as { statut?: unknown } | undefined)?.statut === 'enregistrement'
        ) {
          throw erreurFicheEnEnregistrement();
        }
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

    async rattacherPhoto(numeroLot, assetId, ficheId) {
      await db
        .doc('photos/' + segmentLot(numeroLot))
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
