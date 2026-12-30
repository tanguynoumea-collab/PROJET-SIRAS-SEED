// État de l'écran Sorties : formulaire, contrôle en direct, enregistrement et annulation sous verrou.
// Aucun affichage optimiste : la base affichée n'est remplacée que par la base relue par le dépôt.
// Toute relecture réussie de la base, d'où qu'elle vienne, lève le blocage d'incertitude (04.5 D-10).
import { create } from 'zustand';
import type { UseBoundStore, StoreApi } from 'zustand';
import { enregistrerMouvement } from '../base/enregistrerMouvement';
import type { DemandeMouvement, IssueMouvement } from '../base/enregistrerMouvement';
import { isoDepuisSerie, serieDepuisIso, serieDuJourLocal } from '../domaine/dates/serie';
import type { MouvementAffiche } from '../domaine/mouvements/annulation';
import { controlerMouvement } from '../domaine/mouvements/controlerMouvement';
import type {
  ResultatControleMouvement,
  SaisieMouvement,
  SensAjustement,
  TypeSaisi,
} from '../domaine/mouvements/controlerMouvement';
import { cleIdentifiant } from '../domaine/stock/identifiant';
import type { Plateforme } from '../plateforme/types';
import { baseStore } from './baseStore';
import type { ResultatRelecture } from './baseStore';
import { calculerDisponibilites } from './disponibilites';
import type { Permission } from './disponibilites';
import { abonnerLeveeBlocage, executerEcriture } from './executerEcriture';
import { MESSAGE_BASE_A_RELIRE, RAISON_BASE } from './messages';

export { MESSAGE_BASE_A_RELIRE, MESSAGE_DEJA_EN_COURS } from './messages';

export interface FormulaireMouvement {
  /** Identifiant exact du lot (jamais le seul numéro). */
  lot: string;
  type: TypeSaisi;
  dateIso: string;
  masseTexte: string;
  destination: string;
  destinationHorsListeConfirmee: boolean;
  sens: SensAjustement;
  motif: string;
  /** Sortie de brut (exception, lot À trier seulement). */
  brut: boolean;
  remarque: string;
  /** Mouvement identique à un mouvement existant, confirmé par la case (07.1 D-03). */
  doublonConfirme: boolean;
}

export type ResultatMouvement =
  | { type: 'succes'; message: string; identifiant: string; ligneMouvement: number }
  /** `lot` : le lot de la sortie refusée ; absent pour une annulation (10.1.1 D-01). */
  | { type: 'refus'; message: string; lot?: string }
  | null;

export interface DependancesSorties {
  plateforme: Plateforme;
  horloge: () => Date;
}

export interface SortiesEtat {
  formulaire: FormulaireMouvement;
  /** 'sortie' pendant un enregistrement, numéro de ligne pendant une annulation. */
  enregistrementEnCours: 'sortie' | number | null;
  bloqueJusquaRelecture: boolean;
  messageIncertain: string | null;
  dernierResultat: ResultatMouvement;
  demarrer(deps: DependancesSorties): void;
  permission(): Permission;
  modifier(champs: Partial<FormulaireMouvement>): void;
  preremplirLot(ligne: number, type?: TypeSaisi, brut?: boolean): void;
  reinitialiser(): void;
  /** Geste explicite : vide la saisie et son refus, sauf écriture en cours ou issue incertaine. */
  abandonner(): void;
  controler(): ResultatControleMouvement | null;
  valider(): Promise<IssueMouvement | null>;
  /** Annule ce mouvement s'il est toujours à sa ligne dans la base relue (10.1 D-14). */
  annuler(mouvement: MouvementAffiche): Promise<IssueMouvement | null>;
  relireBase(): Promise<ResultatRelecture>;
}

/** Le lot d'une sortie refusée, ou à l'issue incertaine, qui attend une décision ; `null` : aucune. */
export function lotSortieEnAttente(
  s: Pick<SortiesEtat, 'enregistrementEnCours' | 'dernierResultat'>,
): string | null {
  if (s.enregistrementEnCours === 'sortie' || s.dernierResultat?.type !== 'refus') return null;
  return s.dernierResultat.lot ?? null;
}

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

const AJUSTEMENT: TypeSaisi = "ajustement d'inventaire";

function formulaireVide(horloge: () => Date, destination = ''): FormulaireMouvement {
  return {
    lot: '',
    type: 'sortie chantier',
    dateIso: isoDepuisSerie(serieDuJourLocal(horloge())),
    masseTexte: '',
    destination,
    destinationHorsListeConfirmee: false,
    sens: 'en moins',
    motif: '',
    brut: false,
    remarque: '',
    doublonConfirme: false,
  };
}

const majuscule = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** Masse signée affichée : « − 250 g » pour une sortie, « + 92 g » pour un ajustement en plus. */
function masseSignee(masseG: number): string {
  return `${masseG < 0 ? '+' : '−'} ${nombre.format(Math.abs(masseG))} g`;
}

function saisieDepuis(f: FormulaireMouvement): SaisieMouvement {
  return {
    lot: f.lot,
    type: f.type,
    dateSerie: serieDepuisIso(f.dateIso),
    masseTexte: f.masseTexte,
    destination: f.destination,
    destinationHorsListeConfirmee: f.destinationHorsListeConfirmee,
    sens: f.sens,
    motif: f.motif,
    brut: f.brut,
    remarque: f.remarque,
    doublonConfirme: f.doublonConfirme,
  };
}

export function creerSortiesStore(): UseBoundStore<StoreApi<SortiesEtat>> {
  let deps: DependancesSorties | null = null;
  let desabonner: (() => void) | null = null;
  const horloge = (): Date => (deps === null ? new Date() : deps.horloge());

  return create<SortiesEtat>((set, get) => {
    async function executer(
      demande: DemandeMouvement,
      cle: 'sortie' | number,
    ): Promise<IssueMouvement | null> {
      const refuser = (message: string): void =>
        set({
          dernierResultat: {
            type: 'refus',
            message,
            ...(demande.type === 'mouvement' ? { lot: demande.saisie.lot } : {}),
          },
        });
      const r = await executerEcriture<IssueMouvement>({
        cle: 'sortie',
        permission: () => get().permission(),
        bloque: () => get().bloqueJusquaRelecture,
        enCours: () => get().enregistrementEnCours !== null,
        poserEnCours: (enCours) => set({ enregistrementEnCours: enCours ? cle : null }),
        ecrire: (base, depot) => enregistrerMouvement(demande, { depot, base, horloge }),
        messageErreurInattendue: (detail) =>
          `La sortie n'a pas pu être préparée : ${detail}. Réessayez.`,
        surIncertaine: (issue) => {
          set({ bloqueJusquaRelecture: true, messageIncertain: issue.message });
          refuser(issue.message);
        },
      });
      if (r.type === 'refus_local') {
        refuser(r.message);
        return null;
      }
      const { issue } = r;
      if (issue.type === 'enregistree') {
        const suffixe =
          (issue.retrouveeApresCoupure ? ' (retrouvée après une coupure)' : '') +
          (issue.base === null ? ' La base affichée sera relue avant la prochaine saisie.' : '');
        const message = issue.annulation
          ? `Mouvement annulé : ${nombre.format(Math.abs(issue.masseG))} g remis au lot ${issue.identifiant}.${suffixe}`
          : `Mouvement enregistré (${majuscule(issue.typeMouvement)}) : ${masseSignee(issue.masseG)} pour le lot ${issue.identifiant}.${suffixe}`;
        if (!issue.annulation) get().reinitialiser();
        set({
          dernierResultat: {
            type: 'succes',
            message,
            identifiant: issue.identifiant,
            ligneMouvement: issue.ligne,
          },
        });
      } else if (issue.type === 'refusee') {
        refuser(issue.message);
      }
      return issue;
    }

    return {
      formulaire: formulaireVide(horloge),
      enregistrementEnCours: null,
      bloqueJusquaRelecture: false,
      messageIncertain: null,
      dernierResultat: null,

      demarrer(d) {
        deps = d;
        set({ formulaire: formulaireVide(horloge) });
        // 04.5 D-10 : toute relecture réussie (bandeau, BoutonRelire, restauration, vérification,
        // retour de version) lève le blocage. Un second demarrer remplace l'abonnement.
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

      modifier(champs) {
        const avant = get().formulaire;
        const suivant = { ...avant, ...champs };
        if (champs.type !== undefined && champs.type !== avant.type)
          suivant.motif = champs.motif ?? '';
        if (champs.lot !== undefined || champs.type !== undefined) {
          const etat = baseStore.getState().etat;
          const lots =
            etat.statut === 'pret' ? etat.vue?.parCle.get(cleIdentifiant(suivant.lot)) : undefined;
          const aTrier = lots?.length === 1 && lots[0]?.famille === 'a_trier';
          if (!aTrier || suivant.type === AJUSTEMENT) suivant.brut = false;
        }
        if (champs.destination !== undefined && champs.destination !== avant.destination) {
          suivant.destinationHorsListeConfirmee = champs.destinationHorsListeConfirmee ?? false;
        }
        // Toute modification de ce qui définit le mouvement retire la confirmation du doublon.
        const definitions = [
          'lot',
          'type',
          'dateIso',
          'masseTexte',
          'destination',
          'sens',
          'brut',
        ] as const;
        if (
          champs.doublonConfirme === undefined &&
          definitions.some((c) => suivant[c] !== avant[c])
        ) {
          suivant.doublonConfirme = false;
        }
        set({ formulaire: suivant });
      },

      preremplirLot(ligne, type, brut) {
        // 10.1.1 D-01 : la masse d'une sortie en cours ou refusée ne passe jamais sur un autre lot.
        if (get().enregistrementEnCours === 'sortie' || lotSortieEnAttente(get()) !== null) return;
        const etat = baseStore.getState().etat;
        if (etat.statut !== 'pret') return;
        const calcule = etat.vue?.parLigne.get(ligne);
        if (calcule === undefined) return;
        const avant = get().formulaire;
        const autreLot =
          avant.lot !== '' && cleIdentifiant(avant.lot) !== cleIdentifiant(calcule.lot.identifiant);
        const formulaire: FormulaireMouvement = {
          ...(autreLot ? formulaireVide(horloge, avant.destination) : avant),
          lot: calcule.lot.identifiant,
          brut: brut === true && calcule.famille === 'a_trier',
        };
        if (type !== undefined) {
          formulaire.type = type;
          formulaire.sens = 'en moins';
          formulaire.motif = '';
        }
        set({ formulaire, dernierResultat: null });
      },

      reinitialiser() {
        set({ formulaire: formulaireVide(horloge, get().formulaire.destination) });
      },

      abandonner() {
        const s = get();
        if (s.enregistrementEnCours === 'sortie' || s.bloqueJusquaRelecture) return;
        s.reinitialiser();
        set({ dernierResultat: null });
      },

      controler() {
        const etat = baseStore.getState().etat;
        if (etat.statut !== 'pret' || !etat.vue) return null;
        return controlerMouvement(saisieDepuis(get().formulaire), {
          vue: etat.vue,
          listes: etat.base.classeurV2.listes,
          aujourdhui: serieDuJourLocal(horloge()),
        });
      },

      valider() {
        const saisie = saisieDepuis(get().formulaire);
        return executer({ type: 'mouvement', saisie }, 'sortie');
      },

      async annuler(mouvement) {
        // Son issue remplacerait le refus de la sortie qui attend (DS3-07).
        if (lotSortieEnAttente(get()) !== null) return null;
        return executer({ type: 'annulation', mouvement }, mouvement.ligne);
      },

      async relireBase() {
        // Une relecture en repli ou en échec laisse le blocage : le message d'incertitude est conservé.
        const r = await baseStore.getState().relire();
        if (r === 'ok') {
          set({ bloqueJusquaRelecture: false, messageIncertain: null, dernierResultat: null });
        }
        return r;
      },
    };
  });
}

export const sortiesStore = creerSortiesStore();
export const useSorties = <T>(selecteur: (s: SortiesEtat) => T): T => sortiesStore(selecteur);
