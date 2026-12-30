// État de la modification d'une fiche espèce : ouverture, saisie, enregistrement sous le verrou
// 'espece'. Même machine que gesteStore.
// Aucun affichage optimiste : la base affichée n'est remplacée que par la base relue par le dépôt.
// Le store garde la saisie quand on change d'écran : c'est l'écran qui ferme (D-17).
import { create } from 'zustand';
import type { UseBoundStore, StoreApi } from 'zustand';
import { enregistrerEspece } from '../base/enregistrerEspece';
import type { IssueEspece } from '../base/enregistrerEspece';
import type { CleAttribut } from '../domaine/especes/attributs';
import type { ModificationEspece } from '../domaine/especes/modification';
import { controlerSaisie, rebaserSaisie, saisieInitiale } from '../domaine/especes/saisieEspece';
import type { ChampSaisi, ControleSaisie, SaisieEspece } from '../domaine/especes/saisieEspece';
import type { AttributsEspece } from '../domaine/modele/typesV2';
import type { Plateforme } from '../plateforme/types';
import { baseStore } from './baseStore';
import { calculerDisponibilites } from './disponibilites';
import type { Permission } from './disponibilites';
import { abonnerLeveeBlocage, executerEcriture } from './executerEcriture';
import { MESSAGE_BASE_A_RELIRE, RAISON_BASE } from './messages';

export const MESSAGE_AUCUN_CHANGEMENT = 'Aucun changement à enregistrer';

export type ResultatEspeceAffiche = {
  type: 'succes' | 'info' | 'refus';
  message: string;
  ligne: number;
} | null;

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
  dernierResultat: ResultatEspeceAffiche;
  demarrer(deps: DependancesEspeceStore): void;
  permission(): Permission;
  ouvrir(ligne: number): void;
  fermer(): void;
  changer(cle: CleAttribut, texte: string): void;
  vider(cle: CleAttribut): void;
  retablir(cle: CleAttribut): void;
  controler(): ControleSaisie | null;
  valider(): Promise<IssueEspece | null>;
  relireBase(): Promise<void>;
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
    const refusLocal = (message: string): null => {
      const ligne = get().edition?.ligne ?? -1;
      set({ dernierResultat: { type: 'refus', message, ligne } });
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
      const r = await executerEcriture<IssueEspece>({
        cle: 'espece',
        permission: () => get().permission(),
        bloque: () => get().bloqueJusquaRelecture,
        enCours: () => get().enregistrementEnCours,
        poserEnCours: (enCours) => set({ enregistrementEnCours: enCours }),
        ecrire: (base, depot) => enregistrerEspece(m, { depot, base }),
        messageErreurInattendue: (detail) =>
          `La modification n'a pas pu être préparée : ${detail}. Réessayez.`,
        surIncertaine: (issue) =>
          set({
            bloqueJusquaRelecture: true,
            messageIncertain: issue.message,
            dernierResultat: { type: 'refus', message: issue.message, ligne },
          }),
      });
      if (r.type === 'refus_local') return refusLocal(r.message);
      const { issue } = r;
      if (issue.type === 'enregistree') {
        const message =
          issue.message +
          (issue.retrouveeApresCoupure ? ' (retrouvé après une coupure)' : '') +
          (issue.base === null
            ? ' La base affichée sera relue avant la prochaine modification.'
            : '');
        set({
          edition: null,
          saisie: null,
          tentative: false,
          dernierResultat: { type: 'succes', message, ligne },
        });
      } else if (issue.type === 'refusee') {
        rebaser();
        set({ dernierResultat: { type: 'refus', message: issue.message, ligne } });
      }
      return issue;
    }

    return {
      edition: null,
      saisie: null,
      tentative: false,
      enregistrementEnCours: false,
      bloqueJusquaRelecture: false,
      messageIncertain: null,
      dernierResultat: null,

      demarrer(d) {
        deps = d;
        desabonner?.();
        desabonner = abonnerLeveeBlocage(
          () => get().bloqueJusquaRelecture,
          () => {
            const message = get().messageIncertain;
            const dernier = get().dernierResultat;
            set({
              bloqueJusquaRelecture: false,
              messageIncertain: null,
              dernierResultat:
                dernier?.type === 'refus' &&
                (dernier.message === message || dernier.message === MESSAGE_BASE_A_RELIRE)
                  ? null
                  : dernier,
            });
            rebaser();
          },
        );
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
        if (get().enregistrementEnCours || !get().permission().permis) return;
        const origine = especeAffichee(ligne);
        if (origine === undefined) return;
        set({
          edition: { ligne, origine },
          saisie: saisieInitiale(origine),
          tentative: false,
          dernierResultat: null,
        });
      },

      fermer() {
        if (get().enregistrementEnCours) return;
        set({ edition: null, saisie: null, tentative: false });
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

      async relireBase() {
        const r = await baseStore.getState().relire();
        if (r === 'ok') {
          set({ bloqueJusquaRelecture: false, messageIncertain: null, dernierResultat: null });
        }
      },
    };
  });
}

export const especeStore = creerEspeceStore();
export const useEspece = <T>(selecteur: (s: EspeceEtat) => T): T => especeStore(selecteur);
