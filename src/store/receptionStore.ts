// Store de la réception : file persistante, lecture séquentielle sur clic, saisie, validation, rejet.
// Règles tenues ici : aucun appel à sample hors d'un clic (Pitfall 7), au plus PLAFOND_LECTURE_PAR_CLIC
// fiches lues par clic, un AbortController neuf par appel, une erreur d'arrêt stoppe la file sans
// réessai, l'état en mémoire est la vérité de la session (Pitfall 5), rien d'optimiste à l'enregistrement.
import { create } from 'zustand';
import type { UseBoundStore, StoreApi } from 'zustand';
import {
  controlerReception,
  type ResultatReception,
} from '../domaine/controles/controlerReception';
import type { ChampSaisie, SaisieFiche } from '../domaine/controles/types';
import { MESSAGE_FORMAT_ANCIEN } from '../domaine/xlsx/erreurs';
import type { NomBandeau } from '../domaine/fiche-papier/gabarit';
import { MODE_LECTURE_DEFAUT } from '../domaine/fiche-papier/planDecoupe';
import { saisieDepuisLecture, type IndiceChamp } from '../domaine/fiche-papier/versSaisie';
import { preparerArchive, preparerImagesLecture } from '../domaine/image/preparer';
import { ErreurPhoto, type MoteurImage } from '../domaine/image/moteurImage';
import {
  reprendreFiches,
  reexaminerFiches,
  lotEnregistreAbsent,
  type LotPourJournal,
  enregistrerFiche,
  MESSAGE_A_VERIFIER,
  MESSAGE_DEJA_TRAITEE,
  type CodeRefus,
  type IssueEnregistrement,
} from '../base/enregistrerFiche';
import { MESSAGES_DEPOT, MESSAGE_BASE_EN_REPLI } from '../base/erreurs';
import {
  CODE_FICHE_DEJA_ENREGISTREE,
  CODE_FICHE_EN_ENREGISTREMENT,
  type DepotReception,
  type ErreurFicheStockee,
  type FicheReception,
  type StatutFiche,
} from '../base/reception';
import type { BaseChargee } from '../base/types';
import { lireFiche, type NiveauLecture } from '../plateforme/lireFiche';
import type { Plateforme } from '../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import {
  calculerDisponibilites,
  type Disponibilites,
  type Permission,
} from './disponibilitesReception';

/** D-05 : la file peut contenir plus de fiches, mais un clic n'en lit que 10 au plus. */
export const PLAFOND_LECTURE_PAR_CLIC = 10;
export const PAUSE_ECRITURE_MS = 600;

// 04.5 D-08 : avant que la base soit prête, une raison vraie, jamais « stockage indisponible ».
export const RAISON_CHARGEMENT_BASE = 'Chargement de votre base…';
// 04.5 D-01 : pas de nouvelles fiches par-dessus une file qui n'est pas lue.
export const RAISON_FILE_EN_LECTURE = 'Lecture de vos fiches en cours…';
export const RAISON_FILE_ILLISIBLE =
  "Vos fiches en cours n'ont pas pu être lues : réessayez avant d'ajouter des fiches.";

export interface DependancesReception {
  plateforme: Plateforme;
  reception: DepotReception | null;
  moteur: MoteurImage;
  horloge: () => Date;
}

/** Résultat de « Vérifier dans la base » : la base relue tranche (D-05). */
export type IssueVerification =
  | { statut: 'enregistree'; numeroLot: string; ligne: number }
  | { statut: 'a_valider' }
  | { statut: 'incertaine'; message: string };

type Indices = Readonly<Record<string, Partial<Record<ChampSaisie, IndiceChamp>>>>;

export interface ReceptionEtat {
  statut: 'inactif' | 'chargement' | 'pret' | 'erreur';
  messageErreur: string | null;
  /** Ordre : a_valider, a_lire, enregistrement, enregistree, rejetee. */
  fiches: readonly FicheReception[];
  indices: Indices;
  enLecture: string | null;
  lectureEnCours: boolean;
  arret: {
    raison: 'quota' | 'permanent' | 'session' | 'transitoire';
    message: string;
  } | null;
  nonSauvegardees: ReadonlySet<string>;
  enregistrementEnCours: string | null;
  niveau: NiveauLecture;
  /** Vrai quand l'écriture du niveau a échoué : il ne vaut que pour la visite. */
  reglageNonSauvegarde: boolean;
  disponibilites: Disponibilites;
  demarrer(deps: DependancesReception): Promise<void>;
  /** 04.5 D-01 : relance la lecture de la file après un échec. */
  reessayerFile(): Promise<void>;
  ajouterPhotos(
    fichiers: readonly File[],
  ): Promise<{ ajoutees: number; refus: { nom: string; message: string }[] }>;
  lireFichesRestantes(): Promise<void>;
  arreter(): void;
  relire(id: string): Promise<void>;
  creerFicheManuelle(): Promise<string>;
  basculerManuelle(id: string): void;
  modifierSaisie(id: string, saisie: SaisieFiche): void;
  sauverMaintenant(id: string): Promise<void>;
  controler(id: string): ResultatReception | null;
  valider(id: string): Promise<IssueEnregistrement>;
  rejeter(id: string): Promise<void>;
  verifierDansLaBase(id: string): Promise<IssueVerification>;
  changerNiveau(n: NiveauLecture): Promise<void>;
  /** 04.5 D-03 : nombre de fiches enregistrées dont le lot n'est pas dans ces lots. */
  compterARevalider(lots: readonly LotPourJournal[]): number;
}

const ORDRE: readonly StatutFiche[] = [
  'a_valider',
  'a_lire',
  'enregistrement',
  'enregistree',
  'rejetee',
];

function trier(fiches: readonly FicheReception[]): FicheReception[] {
  return [...fiches].sort(
    (a, b) =>
      ORDRE.indexOf(a.statut) - ORDRE.indexOf(b.statut) ||
      (a.creeLe < b.creeLe ? -1 : a.creeLe > b.creeLe ? 1 : 0),
  );
}

function indicesDe(fiches: readonly FicheReception[]): Indices {
  const resultat: Record<string, Partial<Record<ChampSaisie, IndiceChamp>>> = {};
  for (const f of fiches) {
    if (f.lecture !== null) resultat[f.id] = saisieDepuisLecture(f.lecture.champs).indices;
  }
  return resultat;
}

const messageDe = (e: unknown, defaut: string): string =>
  e instanceof ErreurPhoto ? e.message : defaut;

// 04.5 D-08 : une capacité n'est dite absente que si elle l'est ; avant le démarrage, tout est
// refusé parce que la base se charge.
function disponibilitesVides(): Disponibilites {
  const refus: Permission = { permis: false, raison: RAISON_CHARGEMENT_BASE };
  return {
    ajoutPhoto: refus,
    lecture: refus,
    enregistrement: refus,
    saisieManuelle: refus,
    niveauComplexe: refus,
  };
}

export function creerReceptionStore(): UseBoundStore<StoreApi<ReceptionEtat>> {
  // Éléments d'exécution, hors de l'état affiché.
  let deps: DependancesReception | null = null;
  let controleur: AbortController | null = null;
  let arretDemande = false;
  let desabonner: (() => void) | null = null;
  const minuteurs = new Map<string, ReturnType<typeof setTimeout>>();
  // 04.5 D-02 : remplacements de version déjà réexaminés. Capturé à la création : un store créé
  // après des remplacements ne les rejoue pas.
  let versionsTraitees = baseStore.getState().versionsRemplacees;
  let reexamenEnCours = false;
  // Un réexamen raté n'est retenté qu'après une nouvelle relecture ou un nouveau remplacement.
  let dernierEchec: { versions: number; relectures: number } | null = null;

  return create<ReceptionEtat>((set, get) => {
    const recalculerDisponibilites = (): void => {
      if (deps === null) return;
      const etat = baseStore.getState().etat;
      const calculees = calculerDisponibilites({
        capacites: deps.plateforme.capacites,
        limitesSample: deps.plateforme.limitesSample,
        statutBase: etat.statut,
        baseEnRepli: etat.statut === 'pret' && etat.base.repli,
      });
      const statut = get().statut;
      if (statut !== 'pret') {
        // 04.5 D-01 : file non lue (chargement ou erreur) : ni photo ni saisie par-dessus.
        const refus: Permission = {
          permis: false,
          raison: statut === 'erreur' ? RAISON_FILE_ILLISIBLE : RAISON_FILE_EN_LECTURE,
        };
        set({ disponibilites: { ...calculees, ajoutPhoto: refus, saisieManuelle: refus } });
        return;
      }
      if (etat.statut === 'pret' && !etat.base.classeurV2) {
        // Base au format 1 : la réception n'écrit rien (D-09).
        const refus: Permission = { permis: false, raison: MESSAGE_FORMAT_ANCIEN };
        set({
          disponibilites: {
            ...calculees,
            ajoutPhoto: refus,
            saisieManuelle: refus,
            enregistrement: refus,
          },
        });
        return;
      }
      set({ disponibilites: calculees });
    };

    const remplacerFiche = (fiche: FicheReception): void => {
      const fiches = get().fiches;
      const existe = fiches.some((f) => f.id === fiche.id);
      set({
        fiches: trier(
          existe ? fiches.map((f) => (f.id === fiche.id ? fiche : f)) : [...fiches, fiche],
        ),
      });
    };

    const ficheDe = (id: string): FicheReception | undefined =>
      get().fiches.find((f) => f.id === id);

    const marquer = (id: string, sauvegardee: boolean): void => {
      const suivant = new Set(get().nonSauvegardees);
      if (sauvegardee) suivant.delete(id);
      else suivant.add(id);
      set({ nonSauvegardees: suivant });
    };

    /** Écriture db d'une fiche déjà en mémoire ; un échec la marque « non sauvegardée ». */
    const ecrire = async (fiche: FicheReception): Promise<void> => {
      const reception = deps?.reception ?? null;
      if (reception === null) return;
      try {
        await reception.ecrire(fiche);
        // Une modification arrivée entre-temps garde son marquage (un minuteur est alors en attente).
        if (!minuteurs.has(fiche.id)) marquer(fiche.id, true);
      } catch (erreur) {
        // D-04 : la garde du dépôt refuse d'écraser un document « enregistrement » ; la fiche en
        // mémoire reste telle quelle et rien n'est marqué « non sauvegardé ».
        const code = (erreur as { code?: unknown } | null)?.code;
        if (code === CODE_FICHE_EN_ENREGISTREMENT) return;
        if (code === CODE_FICHE_DEJA_ENREGISTREE) {
          // 04.3 D-01 : la fiche a été enregistrée ailleurs ; la fiche en mémoire prend le document
          // relu, rien n'est marqué non sauvegardé.
          const doc = (erreur as ErreurFicheStockee).document;
          if (doc !== null && doc !== undefined) {
            annulerMinuteur(fiche.id);
            remplacerFiche(doc);
            marquer(fiche.id, true);
          }
          baseStore.getState().marquerARelire();
          return;
        }
        marquer(fiche.id, false);
      }
    };

    const annulerMinuteur = (id: string): void => {
      const m = minuteurs.get(id);
      if (m !== undefined) clearTimeout(m);
      minuteurs.delete(id);
    };

    /** Applique une saisie en mémoire et programme l'écriture regroupée (sans garde). */
    const appliquerSaisie = (id: string, saisie: SaisieFiche): void => {
      const fiche = ficheDe(id);
      if (fiche === undefined) return;
      remplacerFiche({ ...fiche, saisie });
      marquer(id, false);
      annulerMinuteur(id);
      minuteurs.set(
        id,
        setTimeout(() => {
          minuteurs.delete(id);
          const courante = ficheDe(id);
          if (courante === undefined || courante.statut === 'enregistrement') return;
          if (get().enregistrementEnCours === id) return;
          void ecrire(courante);
        }, PAUSE_ECRITURE_MS),
      );
    };

    const niveauEffectif = (): NiveauLecture =>
      get().niveau === 'complex' && get().disponibilites.niveauComplexe.permis
        ? 'complex'
        : 'default';

    /** Lit une fiche. Rend true pour continuer la file, false pour s'arrêter. */
    async function lireUne(fiche: FicheReception): Promise<boolean> {
      const d = deps;
      if (d === null || d.plateforme.sample === null || fiche.photo === null) return false;
      const photo = fiche.photo;
      const arret = (raison: 'permanent' | 'transitoire', message: string): false => {
        set({ arret: { raison, message } });
        return false;
      };
      const versManuel = async (code: string): Promise<true> => {
        const manuelle: FicheReception = {
          ...fiche,
          statut: 'a_valider',
          lecture: null,
          erreurLecture: code,
        };
        remplacerFiche(manuelle);
        await ecrire(manuelle);
        return true;
      };

      let images: Blob[];
      let noms: NomBandeau[];
      try {
        if (d.plateforme.lireAssetBlob === null) {
          return arret('permanent', "La lecture par Claude n'est pas disponible.");
        }
        const blob = await d.plateforme.lireAssetBlob(photo.assetId);
        const prepare = await preparerImagesLecture(
          d.moteur,
          blob,
          d.plateforme.limitesSample?.imagesMax ?? null,
        );
        images = prepare.images;
        noms = prepare.noms;
      } catch (e) {
        if (e instanceof ErreurPhoto) return versManuel('image_illisible');
        return arret('transitoire', "La photo n'a pas pu être relue. Réessayez.");
      }
      if (arretDemande) return false;

      const ctrl = new AbortController();
      controleur = ctrl;
      set({ enLecture: fiche.id });
      const issue = await lireFiche(
        d.plateforme.sample,
        { images, noms },
        { niveau: niveauEffectif(), signal: ctrl.signal },
      );
      controleur = null;

      if (issue.type === 'annulee') return false;
      if (issue.type === 'arret') {
        set({ arret: { raison: issue.raison, message: issue.message } });
        return false;
      }
      if (issue.type === 'manuelle') return versManuel(issue.code);

      const { saisie, indices } = saisieDepuisLecture(issue.champs);
      const lue: FicheReception = {
        ...fiche,
        statut: 'a_valider',
        erreurLecture: null,
        saisie,
        lecture: {
          lueLe: d.horloge().toISOString(),
          niveau: niveauEffectif(),
          mode: noms.length === 1 && noms[0] === 'page' ? 'page' : MODE_LECTURE_DEFAUT,
          champs: issue.champs,
        },
      };
      set({ indices: { ...get().indices, [fiche.id]: indices } });
      remplacerFiche(lue);
      await ecrire(lue);
      return true;
    }

    /**
     * 04.5 D-02 : après un retour de version, un repli accepté ou une restauration, la file est
     * réexaminée comme au démarrage ; une fiche enregistrée dont le lot n'est plus dans la base
     * repasse à valider. La décision s'appuie sur la base relue sous le verrou « reception »,
     * jamais sur la base du store lue avant (04.5 W1).
     */
    async function tenterReexamen(): Promise<void> {
      const reception = deps?.reception ?? null;
      if (reexamenEnCours || reception === null || get().statut !== 'pret') return;
      const { etat, baseARelire, ecritureEnCours, versionsRemplacees, relectures } =
        baseStore.getState();
      if (versionsRemplacees === versionsTraitees) return;
      if (etat.statut !== 'pret' || etat.base.repli || !etat.base.confirmee) return;
      if (baseARelire || ecritureEnCours !== null) return;
      if (
        dernierEchec !== null &&
        dernierEchec.versions === versionsRemplacees &&
        dernierEchec.relectures === relectures
      ) {
        return;
      }
      // Posé avant de prendre le verrou : l'abonnement déclenché par prendreEcriture ne rentre pas.
      reexamenEnCours = true;
      if (!baseStore.getState().prendreEcriture('reception')) {
        reexamenEnCours = false;
        return;
      }
      const echec = (): void => {
        dernierEchec = { versions: versionsRemplacees, relectures };
      };
      try {
        const depot = baseStore.getState().depot;
        if (depot === null) {
          echec();
          return;
        }
        let relue: BaseChargee;
        try {
          relue = await depot.charger();
        } catch {
          echec();
          return;
        }
        if (relue.repli || !relue.confirmee) {
          echec();
          return;
        }
        // La base affichée devient celle qui sert à décider.
        baseStore.getState().remplacer(relue);
        const resultat = await reexaminerFiches(get().fiches, relue, reception);
        for (const f of resultat) if (f !== ficheDe(f.id)) remplacerFiche(f);
        // reexaminerFiches avale les erreurs d'écriture : une fiche au lot absent restée
        // « enregistree » (base assez fraîche) compte comme un échec, retenté plus tard.
        const restees = resultat.some(
          (f) =>
            lotEnregistreAbsent(f, relue.classeurV2?.lots ?? []) &&
            f.journal !== null &&
            relue.seq >= f.journal.seqAvant,
        );
        if (restees) echec();
        else {
          versionsTraitees = versionsRemplacees;
          dernierEchec = null;
        }
      } catch {
        echec();
      } finally {
        reexamenEnCours = false;
        baseStore.getState().libererEcriture('reception');
      }
    }

    async function seanceDeLecture(cible: () => FicheReception | undefined): Promise<void> {
      if (get().lectureEnCours || !get().disponibilites.lecture.permis) return;
      arretDemande = false;
      set({ lectureEnCours: true, arret: null });
      try {
        for (let n = 0; n < PLAFOND_LECTURE_PAR_CLIC; n++) {
          if (arretDemande) break;
          const fiche = cible();
          if (fiche === undefined) break;
          if (!(await lireUne(fiche))) break;
        }
      } finally {
        controleur = null;
        set({ lectureEnCours: false, enLecture: null });
      }
    }

    return {
      statut: 'inactif',
      messageErreur: null,
      fiches: [],
      indices: {},
      enLecture: null,
      lectureEnCours: false,
      arret: null,
      nonSauvegardees: new Set<string>(),
      enregistrementEnCours: null,
      niveau: 'default',
      reglageNonSauvegarde: false,
      disponibilites: disponibilitesVides(),

      async demarrer(dependances) {
        deps = dependances;
        desabonner?.();
        desabonner = baseStore.subscribe(() => {
          recalculerDisponibilites();
          void tenterReexamen();
        });
        set({ statut: 'chargement', messageErreur: null });
        recalculerDisponibilites();
        const reception = dependances.reception;
        if (reception === null) {
          set({ statut: 'pret', fiches: [], indices: {} });
          recalculerDisponibilites();
          return;
        }
        try {
          let { fiches } = await reception.lister();
          const etat = baseStore.getState().etat;
          if (etat.statut === 'pret') {
            fiches = await reprendreFiches(fiches, etat.base, reception);
          }
          const supprimees = await reception.menage(dependances.horloge());
          if (supprimees > 0) {
            const relue = await reception.lister();
            fiches =
              etat.statut === 'pret'
                ? await reprendreFiches(relue.fiches, etat.base, reception)
                : relue.fiches;
          }
          const niveau = await reception.lireNiveau();
          set({ statut: 'pret', fiches: trier(fiches), indices: indicesDe(fiches), niveau });
          recalculerDisponibilites();
          // 04.5 D-02 : un remplacement survenu avant ou pendant la lecture de la file.
          void tenterReexamen();
        } catch {
          set({
            statut: 'erreur',
            messageErreur: "La file de réception n'a pas pu être relue. Réessayez dans un instant.",
          });
          recalculerDisponibilites();
        }
      },

      // 04.5 D-01 : « Réessayer » relance la lecture de la file avec les mêmes dépendances.
      async reessayerFile() {
        if (deps !== null) await get().demarrer(deps);
      },

      async ajouterPhotos(fichiers) {
        const refus: { nom: string; message: string }[] = [];
        let ajoutees = 0;
        const d = deps;
        const permission = get().disponibilites.ajoutPhoto;
        if (
          d === null ||
          d.reception === null ||
          d.plateforme.assets === null ||
          !permission.permis
        ) {
          const message = permission.raison ?? "L'ajout de photos n'est pas disponible.";
          return { ajoutees: 0, refus: fichiers.map((f) => ({ nom: f.name, message })) };
        }
        for (const fichier of fichiers) {
          try {
            const archive = await preparerArchive(d.moteur, fichier);
            const depose = await d.plateforme.assets.upload(archive.blob, { type: 'image/jpeg' });
            const fiche = await d.reception.creer({
              source: 'photo',
              photo: {
                assetId: depose.id,
                largeur: archive.largeur,
                hauteur: archive.hauteur,
                octets: archive.octets,
              },
            });
            remplacerFiche(fiche);
            ajoutees += 1;
          } catch (e) {
            refus.push({
              nom: fichier.name,
              message: messageDe(e, "Cette photo n'a pas pu être rangée. Réessayez."),
            });
          }
        }
        return { ajoutees, refus };
      },

      async lireFichesRestantes() {
        // Fiches « à lire » dans l'ordre de la file, chacune au plus une fois par clic.
        const vues = new Set<string>();
        await seanceDeLecture(() => {
          const suivante = get()
            .fiches.filter((f) => f.statut === 'a_lire' && f.photo !== null && !vues.has(f.id))
            .sort((a, b) => (a.creeLe < b.creeLe ? -1 : 1))[0];
          if (suivante !== undefined) vues.add(suivante.id);
          return suivante;
        });
      },

      arreter() {
        arretDemande = true;
        controleur?.abort();
      },

      async relire(id) {
        const fiche = ficheDe(id);
        if (fiche === undefined || fiche.photo === null) return;
        if (fiche.statut !== 'a_valider' && fiche.statut !== 'a_lire') return;
        let donnee = false;
        await seanceDeLecture(() => {
          if (donnee) return undefined;
          donnee = true;
          return ficheDe(id);
        });
      },

      async creerFicheManuelle() {
        const permission = get().disponibilites.saisieManuelle;
        const reception = deps?.reception ?? null;
        if (!permission.permis || reception === null) {
          throw new Error(permission.raison ?? 'La saisie à la main est indisponible.');
        }
        const fiche = await reception.creer({ source: 'manuelle', photo: null });
        remplacerFiche(fiche);
        return fiche.id;
      },

      basculerManuelle(id) {
        const fiche = ficheDe(id);
        if (fiche === undefined || fiche.statut !== 'a_lire') return;
        const manuelle: FicheReception = {
          ...fiche,
          statut: 'a_valider',
          erreurLecture: 'manuelle',
        };
        remplacerFiche(manuelle);
        void ecrire(manuelle);
      },

      modifierSaisie(id, saisie) {
        const fiche = ficheDe(id);
        // D-04 : pendant l'enregistrement, la saisie et le journal ne bougent plus.
        if (fiche === undefined || fiche.statut === 'enregistrement') return;
        if (get().enregistrementEnCours === id) return;
        appliquerSaisie(id, saisie);
      },

      async sauverMaintenant(id) {
        annulerMinuteur(id);
        const fiche = ficheDe(id);
        if (fiche !== undefined) await ecrire(fiche);
      },

      controler(id) {
        const fiche = ficheDe(id);
        const etat = baseStore.getState().etat;
        if (fiche === undefined || etat.statut !== 'pret' || deps === null) return null;
        const v2 = etat.base.classeurV2;
        if (!v2) return null;
        const numerosFile = get()
          .fiches.filter(
            (f) => f.id !== id && (f.statut === 'a_valider' || f.statut === 'enregistrement'),
          )
          .map((f) => (f.saisie.textes.numeroLot ?? '').trim())
          .filter((n) => n !== '');
        return controlerReception(fiche.saisie, {
          listes: v2.listes,
          lots: v2.lots,
          numerosFile,
          aujourdhui: deps.horloge(),
        });
      },

      async valider(id) {
        const fiche = ficheDe(id);
        if (fiche === undefined || deps === null || deps.reception === null) {
          throw new Error('Fiche introuvable.');
        }
        const refus = (code: CodeRefus, message: string): IssueEnregistrement => ({
          type: 'refusee',
          code,
          message,
          fiche,
        });
        // D-05 : une fiche à l'issue incertaine ne se revalide jamais, seule la base relue la résout.
        if (fiche.statut === 'enregistrement') {
          return refus('a_verifier', MESSAGE_A_VERIFIER);
        }
        if (get().enregistrementEnCours !== null) {
          return refus('verrou_occupe', 'Un enregistrement est déjà en cours.');
        }
        const permission = get().disponibilites.enregistrement;
        const etatInitial = baseStore.getState().etat;
        const depot = baseStore.getState().depot;
        if (!permission.permis || etatInitial.statut !== 'pret' || depot === null) {
          return refus(
            'capacite_absente',
            permission.raison ?? "Votre base n'est pas encore ouverte.",
          );
        }
        if (!baseStore.getState().prendreEcriture('reception')) {
          return refus('verrou_occupe', MESSAGE_ECRITURE_EN_COURS);
        }
        set({ enregistrementEnCours: id });
        try {
          // D-03 : une base marquée « à relire » est relue avant toute écriture.
          const ajour = await baseStore.getState().assurerBaseAJour();
          if (ajour === 'repli') return refus('base_en_repli', MESSAGE_BASE_EN_REPLI);
          if (ajour === 'echec') return refus('injoignable', MESSAGES_DEPOT.injoignable);
          const etat = baseStore.getState().etat;
          if (etat.statut !== 'pret') {
            return refus('capacite_absente', "Votre base n'est pas encore ouverte.");
          }
          await get().sauverMaintenant(id);
          const aValider = ficheDe(id) ?? fiche;
          // 04.3 D-04 : fiche déjà enregistrée depuis un autre appareil, rien à écrire.
          if (aValider.statut === 'enregistree') {
            baseStore.getState().marquerARelire();
            return {
              type: 'refusee',
              code: 'deja_traitee',
              message: MESSAGE_DEJA_TRAITEE,
              fiche: aValider,
            };
          }
          const numerosFile = get()
            .fiches.filter(
              (f) => f.id !== id && (f.statut === 'a_valider' || f.statut === 'enregistrement'),
            )
            .map((f) => (f.saisie.textes.numeroLot ?? '').trim())
            .filter((n) => n !== '');
          const issue = await enregistrerFiche(aValider, {
            depot,
            reception: deps.reception,
            base: etat.base,
            horloge: deps.horloge,
            numerosFile,
          });
          if (issue.type === 'enregistree') {
            if (issue.base !== null) baseStore.getState().remplacer(issue.base);
            else baseStore.getState().marquerARelire();
            remplacerFiche(issue.fiche);
            marquer(id, true);
          } else {
            remplacerFiche(issue.fiche);
            if (issue.code === 'deja_traitee') {
              baseStore.getState().marquerARelire();
              marquer(id, true);
            }
            // FIAB-011 : issue incertaine (fiche restée « enregistrement »), la base est à relire.
            if (issue.fiche.statut === 'enregistrement') baseStore.getState().marquerARelire();
            if (issue.code === 'numero_change') {
              // Le nouveau numéro proposé n'est pas encore en db : écriture regroupée.
              appliquerSaisie(id, issue.fiche.saisie);
            }
          }
          return issue;
        } finally {
          set({ enregistrementEnCours: null });
          baseStore.getState().libererEcriture('reception');
        }
      },

      async rejeter(id) {
        const fiche = ficheDe(id);
        if (fiche === undefined || fiche.statut === 'enregistrement') return;
        if (get().enregistrementEnCours === id) return;
        annulerMinuteur(id);
        const rejetee: FicheReception = { ...fiche, statut: 'rejetee' };
        remplacerFiche(rejetee);
        await ecrire(rejetee);
      },

      // D-05 : seule la base relue tranche, jamais une nouvelle validation.
      async verifierDansLaBase(id) {
        const fiche = ficheDe(id);
        if (fiche === undefined) return { statut: 'incertaine', message: 'Fiche introuvable.' };
        if (fiche.statut === 'a_valider') return { statut: 'a_valider' };
        if (fiche.statut === 'enregistree') {
          return {
            statut: 'enregistree',
            numeroLot: fiche.resultat?.numeroLot ?? '',
            ligne: fiche.resultat?.ligne ?? 0,
          };
        }
        if (fiche.statut !== 'enregistrement') {
          return { statut: 'incertaine', message: "Cette fiche n'est pas à vérifier." };
        }
        const reception = deps?.reception ?? null;
        if (reception === null) {
          return { statut: 'incertaine', message: MESSAGES_DEPOT.capacite_absente };
        }
        if (!baseStore.getState().prendreEcriture('reception')) {
          return { statut: 'incertaine', message: MESSAGE_ECRITURE_EN_COURS };
        }
        set({ enregistrementEnCours: id });
        try {
          const relecture = await baseStore.getState().relire();
          if (relecture === 'echec') {
            return { statut: 'incertaine', message: MESSAGES_DEPOT.injoignable };
          }
          if (relecture === 'repli') {
            return { statut: 'incertaine', message: MESSAGE_BASE_EN_REPLI };
          }
          // La base relue vient du store, jamais d'une variable capturée avant la relecture.
          const etat = baseStore.getState().etat;
          if (etat.statut !== 'pret') {
            return { statut: 'incertaine', message: MESSAGES_DEPOT.injoignable };
          }
          const [resolue] = await reprendreFiches([fiche], etat.base, reception);
          if (resolue === undefined) {
            return { statut: 'incertaine', message: MESSAGES_DEPOT.injoignable };
          }
          remplacerFiche(resolue);
          if (resolue.statut === 'enregistree' && resolue.resultat !== null) {
            return {
              statut: 'enregistree',
              numeroLot: resolue.resultat.numeroLot,
              ligne: resolue.resultat.ligne,
            };
          }
          if (resolue.statut === 'a_valider') return { statut: 'a_valider' };
          return {
            statut: 'incertaine',
            message: "La vérification n'a pas pu aboutir : réessayez dans un instant.",
          };
        } finally {
          set({ enregistrementEnCours: null });
          baseStore.getState().libererEcriture('reception');
        }
      },

      async changerNiveau(n) {
        if (n === 'complex' && !get().disponibilites.niveauComplexe.permis) return;
        set({ niveau: n, reglageNonSauvegarde: false });
        try {
          await deps?.reception?.ecrireNiveau(n);
        } catch {
          // le niveau reste valable pour cette session
          set({ reglageNonSauvegarde: true });
        }
      },

      // 04.5 D-03 : sert à la confirmation « Revenir à cette version… ».
      compterARevalider(lots) {
        return get().fiches.filter((f) => lotEnregistreAbsent(f, lots)).length;
      },
    };
  });
}

export const receptionStore = creerReceptionStore();

export const useReception = <T>(selecteur: (s: ReceptionEtat) => T): T => receptionStore(selecteur);
