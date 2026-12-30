// État de la modification d'une fiche espèce : ouverture, saisie, enregistrement sous le verrou
// 'espece'. Même machine que gesteStore.
// Aucun affichage optimiste : la base affichée n'est remplacée que par la base relue par le dépôt.
// Changer d'écran ne ferme rien. Passer à une autre fiche ferme la saisie (D-17), sauf pendant une
// écriture ou tant qu'un refus attend : elle est alors gardée jusqu'à « Abandonner » (10.1 D-03).
import { create } from 'zustand';
import type { UseBoundStore, StoreApi } from 'zustand';
import { enregistrerEspece } from '../base/enregistrerEspece';
import type { IssueEspece } from '../base/enregistrerEspece';
import type { CleAttribut } from '../domaine/especes/attributs';
import { modificationRetrouvee } from '../domaine/especes/modification';
import type { ModificationEspece } from '../domaine/especes/modification';
import { controlerSaisie, rebaserSaisie, saisieInitiale } from '../domaine/especes/saisieEspece';
import type { ChampSaisi, ControleSaisie, SaisieEspece } from '../domaine/especes/saisieEspece';
import type { AttributsEspece } from '../domaine/modele/typesV2';
import type { Plateforme } from '../plateforme/types';
import { baseStore } from './baseStore';
import type { ResultatRelecture } from './baseStore';
import { calculerDisponibilites } from './disponibilites';
import type { Permission } from './disponibilites';
import { abonnerLeveeBlocage, executerEcriture } from './executerEcriture';
import { MESSAGE_BASE_A_RELIRE, RAISON_BASE } from './messages';

export const MESSAGE_AUCUN_CHANGEMENT = 'Aucun changement à enregistrer';
export const SUITE_NON_RETROUVEE = 'Vous pouvez réessayer.';
export const MESSAGE_NON_RETROUVEE = `La modification n'a pas été enregistrée. ${SUITE_NON_RETROUVEE}`;
export const MESSAGE_RETROUVEE = 'La modification était bien enregistrée.';
export const MESSAGE_A_VERIFIER =
  'Cette espèce a changé de place dans la base. Vérifiez sa fiche avant de réessayer.';

export type ResultatEspeceAffiche = {
  type: 'succes' | 'info' | 'refus';
  message: string;
  ligne: number;
} | null;

/**
 * Ce qu'une relecture a dit d'une modification incertaine dont la saisie n'est plus ouverte. À part de
 * `dernierResultat`, que la modification d'une autre espèce remplace.
 */
export interface SortModification {
  issue: 'ecrite' | 'non_ecrite' | 'a_verifier';
  ligne: number;
  espece: string;
  /** Déjà affiché sur la fiche de l'espèce : le bandeau ne le répète pas. */
  lu: boolean;
}

export interface DependancesEspeceStore {
  plateforme: Plateforme;
}

export interface EspeceEtat {
  /** `origine` : les valeurs lues à l'ouverture, ou relues après un refus. */
  edition: { ligne: number; origine: AttributsEspece } | null;
  saisie: SaisieEspece | null;
  tentative: boolean;
  enregistrementEnCours: boolean;
  bloqueJusquaRelecture: boolean;
  messageIncertain: string | null;
  /** La modification à l'issue incertaine : la prochaine relecture dit si elle a été écrite. */
  modificationIncertaine: ModificationEspece | null;
  dernierResultat: ResultatEspeceAffiche;
  /** Un par espèce au plus. */
  sorts: readonly SortModification[];
  demarrer(deps: DependancesEspeceStore): void;
  permission(): Permission;
  ouvrir(ligne: number): void;
  /** « Annuler » : ferme la saisie, sauf pendant une écriture. */
  fermer(): void;
  /** Changement de fiche : ferme, sauf écriture en cours ou refus en attente. */
  quitter(): void;
  /** Geste explicite : ferme et efface le résultat, sauf écriture en cours ou issue incertaine. */
  abandonner(): void;
  marquerSortLu(espece: string): void;
  /** « Compris ». */
  oublierSort(espece: string): void;
  changer(cle: CleAttribut, texte: string): void;
  vider(cle: CleAttribut): void;
  retablir(cle: CleAttribut): void;
  controler(): ControleSaisie | null;
  valider(): Promise<IssueEspece | null>;
  relireBase(): Promise<ResultatRelecture>;
}

/** Une saisie refusée, ou à l'issue incertaine, que l'utilisatrice n'a pas encore reprise. */
export function especeEnAttente(s: Pick<EspeceEtat, 'edition' | 'dernierResultat'>): boolean {
  return (
    s.edition !== null &&
    s.dernierResultat?.type === 'refus' &&
    s.dernierResultat.ligne === s.edition.ligne
  );
}

/** Le sort que la fiche de cette espèce affiche elle-même ; « à vérifier » reste au bandeau. */
export function sortSurFiche(
  sorts: readonly SortModification[],
  fiche: Pick<AttributsEspece, 'ligne' | 'espece'> | null | undefined,
): SortModification | undefined {
  return sorts.find(
    (s) => s.issue !== 'a_verifier' && s.ligne === fiche?.ligne && s.espece === fiche.espece,
  );
}

/** L'espèce de la base affichée à cette ligne. */
function especeAffichee(ligne: number): AttributsEspece | undefined {
  const etat = baseStore.getState().etat;
  if (etat.statut !== 'pret') return undefined;
  return etat.base.classeurV2.attributsEspeces.find((a) => a.ligne === ligne);
}

export function creerEspeceStore(): UseBoundStore<StoreApi<EspeceEtat>> {
  let deps: DependancesEspeceStore | null = null;
  let desabonner: (() => void) | null = null;

  return create<EspeceEtat>((set, get) => {
    const FERMEE = { edition: null, saisie: null, tentative: false };

    const refusLocal = (message: string, fin: Partial<EspeceEtat> = {}): null => {
      const ligne = get().edition?.ligne ?? -1;
      set({ ...fin, dernierResultat: { type: 'refus', message, ligne } });
      return null;
    };

    /** Modifie un champ de la saisie ; « Aucun changement » ne vaut plus après. */
    function saisir(cle: CleAttribut, champ: (avant: ChampSaisi) => ChampSaisi): void {
      const { saisie, dernierResultat } = get();
      if (saisie === null) return;
      set({
        saisie: { ...saisie, [cle]: champ(saisie[cle]) },
        dernierResultat: dernierResultat?.type === 'info' ? null : dernierResultat,
      });
    }

    /**
     * Après un refus ou à la levée d'un blocage : l'origine devient l'espèce relue, ce que
     * l'utilisatrice a changé est gardé. Jamais sur une simple relecture (D-10), ni sur un repli.
     */
    function rebaser(): void {
      const { edition, saisie } = get();
      const etat = baseStore.getState().etat;
      if (edition === null || saisie === null || etat.statut !== 'pret' || etat.base.repli) return;
      const { ligne, origine } = edition;
      const relue = especeAffichee(ligne);
      if (relue === undefined || relue.code !== origine.code || relue.espece !== origine.espece) {
        return;
      }
      set({
        edition: { ligne, origine: relue },
        saisie: rebaserSaisie(origine, relue, saisie),
      });
    }

    async function executer(m: ModificationEspece): Promise<IssueEspece | null> {
      const { ligne } = m;
      let prise = false;
      const r = await executerEcriture<IssueEspece>({
        cle: 'espece',
        permission: () => get().permission(),
        bloque: () => get().bloqueJusquaRelecture,
        enCours: () => get().enregistrementEnCours,
        poserEnCours: (enCours) => {
          // La fin est posée avec le résultat, d'un seul coup : un écran rendu entre les deux ne
          // verrait pas le refus et jetterait la saisie (10.1 D-03).
          if (!enCours) return;
          prise = true;
          // L'ancien refus ne vaut plus : sans cela, il s'afficherait encore pendant le nouvel essai.
          set({ enregistrementEnCours: true, dernierResultat: null });
        },
        ecrire: (base, depot) => enregistrerEspece(m, { depot, base }),
        messageErreurInattendue: (detail) =>
          `La modification n'a pas pu être préparée : ${detail}. Réessayez.`,
        surIncertaine: (issue) =>
          set({
            enregistrementEnCours: false,
            bloqueJusquaRelecture: true,
            messageIncertain: issue.message,
            modificationIncertaine: m,
            dernierResultat: { type: 'refus', message: issue.message, ligne },
          }),
      }).catch((e: unknown) => {
        if (prise) set({ enregistrementEnCours: false });
        throw e;
      });
      // Un refus parce qu'une écriture est déjà en cours ne la termine pas : seul l'appel qui l'a
      // prise la rend.
      const fin = prise ? { enregistrementEnCours: false } : {};
      if (r.type === 'refus_local') return refusLocal(r.message, fin);
      const { issue } = r;
      if (issue.type === 'enregistree') {
        const message =
          issue.message +
          (issue.retrouveeApresCoupure ? ' (retrouvé après une coupure)' : '') +
          (issue.base === null
            ? ' La base affichée sera relue avant la prochaine modification.'
            : '');
        get().oublierSort(m.espece);
        set({ ...fin, ...FERMEE, dernierResultat: { type: 'succes', message, ligne } });
      } else if (issue.type === 'refusee') {
        rebaser();
        set({ ...fin, dernierResultat: { type: 'refus', message: issue.message, ligne } });
      }
      return issue;
    }

    /** Une relecture réussie, d'où qu'elle vienne, dit si la modification était écrite (10.1 D-08). */
    function leverBlocage(): void {
      const { modificationIncertaine: m, messageIncertain, dernierResultat: dernier } = get();
      const leve = {
        bloqueJusquaRelecture: false,
        messageIncertain: null,
        modificationIncertaine: null,
      };
      const perime =
        dernier?.type === 'refus' &&
        (dernier.message === messageIncertain || dernier.message === MESSAGE_BASE_A_RELIRE);
      const dernierResultat = perime ? null : dernier;
      if (m === null) {
        set({ ...leve, dernierResultat });
        rebaser();
        return;
      }

      const { ligne, code, espece } = m;
      const porteSurM = (a: AttributsEspece | undefined): boolean =>
        a?.ligne === ligne && a.code === code && a.espece === espece;
      // Une autre espèce a pu être ouverte entre-temps : sa saisie n'est pas touchée.
      const editionDeM = porteSurM(get().edition?.origine);
      const relue = especeAffichee(ligne);
      // `modificationRetrouvee` rend aussi faux quand l'espèce a changé de place : rien ne dit alors
      // que la modification n'a pas été écrite.
      const deplacee = !porteSurM(relue);
      const ecrite = relue !== undefined && modificationRetrouvee([relue], m);
      if (editionDeM && !deplacee && !ecrite) {
        rebaser();
        set({ ...leve, dernierResultat: { type: 'refus', message: MESSAGE_NON_RETROUVEE, ligne } });
        return;
      }
      // Plus aucune saisie de cette espèce : son sort est gardé à part, avec son nom.
      const issue = deplacee ? 'a_verifier' : ecrite ? 'ecrite' : 'non_ecrite';
      set({
        ...leve,
        ...(editionDeM ? FERMEE : {}),
        dernierResultat: editionDeM ? null : dernierResultat,
        sorts: [
          ...get().sorts.filter((s) => !s.lu && s.espece !== espece),
          { issue, ligne, espece, lu: false },
        ],
      });
    }

    return {
      edition: null,
      saisie: null,
      tentative: false,
      enregistrementEnCours: false,
      bloqueJusquaRelecture: false,
      messageIncertain: null,
      modificationIncertaine: null,
      dernierResultat: null,
      sorts: [],

      demarrer(d) {
        deps = d;
        desabonner?.();
        desabonner = abonnerLeveeBlocage(() => get().bloqueJusquaRelecture, leverBlocage);
      },

      permission() {
        const etat = baseStore.getState().etat;
        if (deps === null || etat.statut !== 'pret') return { permis: false, raison: RAISON_BASE };
        return calculerDisponibilites({
          capacites: deps.plateforme.capacites,
          limitesSample: deps.plateforme.limitesSample,
          statutBase: 'pret',
          baseEnRepli: etat.base.repli,
        }).enregistrement;
      },

      ouvrir(ligne) {
        const s = get();
        if (s.enregistrementEnCours || baseStore.getState().ecritureEnCours !== null) return;
        // Une saisie refusée attend : l'ouvrir ailleurs la jetterait (10.1 D-04).
        if (especeEnAttente(s) || !s.permission().permis) return;
        const origine = especeAffichee(ligne);
        if (origine === undefined) return;
        set({
          edition: { ligne, origine },
          saisie: saisieInitiale(origine),
          tentative: false,
          dernierResultat: null,
          // Reprendre l'espèce répond à son sort, sauf « à vérifier », qui attend « Compris ».
          sorts: s.sorts.filter((x) => x.espece !== origine.espece || x.issue === 'a_verifier'),
        });
      },

      fermer() {
        if (get().enregistrementEnCours) return;
        set(FERMEE);
      },

      quitter() {
        if (especeEnAttente(get())) return;
        get().fermer();
      },

      abandonner() {
        const s = get();
        if (s.enregistrementEnCours || s.bloqueJusquaRelecture) return;
        set({ ...FERMEE, dernierResultat: null });
      },

      marquerSortLu(espece) {
        set({ sorts: get().sorts.map((s) => (s.espece === espece ? { ...s, lu: true } : s)) });
      },

      oublierSort(espece) {
        set({ sorts: get().sorts.filter((s) => s.espece !== espece) });
      },

      changer(cle, texte) {
        saisir(cle, () => ({ texte, vider: false }));
      },

      vider(cle) {
        saisir(cle, (avant) => ({ ...avant, vider: true }));
      },

      retablir(cle) {
        const { edition } = get();
        if (edition === null) return;
        saisir(cle, () => saisieInitiale(edition.origine)[cle]);
      },

      controler() {
        const { edition, saisie } = get();
        if (edition === null || saisie === null) return null;
        return controlerSaisie(edition.origine, saisie);
      },

      valider() {
        const controle = get().controler();
        const { edition } = get();
        if (controle === null || edition === null) {
          return Promise.resolve(refusLocal(RAISON_BASE));
        }
        set({ tentative: true });
        if (controle.modification === null) {
          const sansErreur = Object.keys(controle.erreurs).length === 0;
          set({
            dernierResultat: sansErreur
              ? { type: 'info', message: MESSAGE_AUCUN_CHANGEMENT, ligne: edition.ligne }
              : null,
          });
          return Promise.resolve(null);
        }
        return executer(controle.modification);
      },

      relireBase() {
        // Le blocage est levé par l'abonnement : un `set` de plus effacerait son message.
        return baseStore.getState().relire();
      },
    };
  });
}

export const especeStore = creerEspeceStore();
export const useEspece = <T>(selecteur: (s: EspeceEtat) => T): T => especeStore(selecteur);
