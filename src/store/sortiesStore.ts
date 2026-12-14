// État de l'écran Sorties : formulaire, contrôle en direct, enregistrement et annulation sous verrou.
// Aucun affichage optimiste : la base affichée n'est remplacée que par la base relue par le dépôt.
// Toute relecture réussie de la base, d'où qu'elle vienne, lève le blocage d'incertitude (04.5 D-10).
import { create } from 'zustand';
import type { UseBoundStore, StoreApi } from 'zustand';
import { enregistrerMouvement } from '../base/enregistrerMouvement';
import type { DemandeMouvement, IssueMouvement } from '../base/enregistrerMouvement';
import { MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from '../base/erreurs';
import { isoDepuisSerie, serieDepuisIso, serieDuJourLocal } from '../domaine/dates/serie';
import { controlerMouvement } from '../domaine/mouvements/controlerMouvement';
import type {
  ResultatControleMouvement,
  SaisieMouvement,
  SensAjustement,
  TypeSaisi,
} from '../domaine/mouvements/controlerMouvement';
import { cleIdentifiant } from '../domaine/stock/identifiant';
import type { Plateforme } from '../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import { calculerDisponibilites } from './disponibilitesReception';
import type { Permission } from './disponibilitesReception';

export const MESSAGE_DEJA_EN_COURS = 'Un enregistrement est déjà en cours.';
export const MESSAGE_BASE_A_RELIRE = 'Relisez la base avant de continuer.';
const RAISON_BASE = "Votre base n'est pas encore ouverte.";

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
  | { type: 'refus'; message: string }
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
  controler(): ResultatControleMouvement | null;
  valider(): Promise<IssueMouvement | null>;
  annuler(ligneMouvement: number): Promise<IssueMouvement | null>;
  relireBase(): Promise<void>;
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

/** Détail court d'une exception, pour un message affiché (07.1 D-06). */
function detailCourt(e: unknown): string {
  const brut = (e instanceof Error ? e.message : String(e)).replace(/[.]+$/, '');
  return brut.length > 120 ? `${brut.slice(0, 120)}…` : brut;
}

export function creerSortiesStore(): UseBoundStore<StoreApi<SortiesEtat>> {
  let deps: DependancesSorties | null = null;
  let desabonner: (() => void) | null = null;
  const horloge = (): Date => (deps === null ? new Date() : deps.horloge());

  return create<SortiesEtat>((set, get) => {
    const refusLocal = (message: string): null => {
      set({ dernierResultat: { type: 'refus', message } });
      return null;
    };

    async function executer(
      demande: DemandeMouvement,
      cle: 'sortie' | number,
    ): Promise<IssueMouvement | null> {
      if (get().bloqueJusquaRelecture) return refusLocal(MESSAGE_BASE_A_RELIRE);
      if (get().enregistrementEnCours !== null) return refusLocal(MESSAGE_DEJA_EN_COURS);
      const permission = get().permission();
      const { etat, depot } = baseStore.getState();
      if (!permission.permis || etat.statut !== 'pret' || depot === null) {
        return refusLocal(permission.raison ?? RAISON_BASE);
      }
      if (!baseStore.getState().prendreEcriture('sortie')) {
        return refusLocal(MESSAGE_ECRITURE_EN_COURS);
      }
      set({ enregistrementEnCours: cle });
      let issue: IssueMouvement | null = null;
      let refusAvantEcriture: string | null = null;
      try {
        // La base affichée peut être à relire (relecture ratée après une écriture, D-03) :
        // jamais d'écriture sans l'avoir relue, ni depuis une base en repli.
        const ajour = await baseStore.getState().assurerBaseAJour();
        if (ajour === 'repli') refusAvantEcriture = MESSAGE_BASE_EN_REPLI;
        else if (ajour === 'echec') refusAvantEcriture = MESSAGES_DEPOT.injoignable;
        else {
          const etatAJour = baseStore.getState().etat;
          if (etatAJour.statut !== 'pret') refusAvantEcriture = RAISON_BASE;
          else
            issue = await enregistrerMouvement(demande, {
              depot,
              base: etatAJour.base,
              horloge,
            });
        }
      } catch (e) {
        // 07.1 D-06 : une exception de préparation (classeur illisible, bug) devient un refus affiché.
        refusAvantEcriture = `La sortie n'a pas pu être préparée : ${detailCourt(e)}. Réessayez.`;
      } finally {
        set({ enregistrementEnCours: null });
        baseStore.getState().libererEcriture('sortie');
      }

      if (issue === null) return refusLocal(refusAvantEcriture ?? RAISON_BASE);

      if (issue.type === 'enregistree') {
        if (issue.base !== null) baseStore.getState().remplacer(issue.base);
        else baseStore.getState().marquerARelire();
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
        if (issue.baseRelue !== undefined) baseStore.getState().remplacer(issue.baseRelue);
        set({ dernierResultat: { type: 'refus', message: issue.message } });
      } else {
        // D-05 (04.2) : une issue incertaine oblige à relire la base avant toute écriture.
        baseStore.getState().marquerARelire();
        set({
          bloqueJusquaRelecture: true,
          messageIncertain: issue.message,
          dernierResultat: { type: 'refus', message: issue.message },
        });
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
        desabonner = baseStore.subscribe((s, avant) => {
          if (s.relectures === avant.relectures || !get().bloqueJusquaRelecture) return;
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
        });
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
        const etat = baseStore.getState().etat;
        if (etat.statut !== 'pret') return;
        const calcule = etat.vue?.parLigne.get(ligne);
        if (calcule === undefined) return;
        const formulaire: FormulaireMouvement = {
          ...get().formulaire,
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

      annuler(ligneMouvement) {
        return executer({ type: 'annulation', ligneMouvement }, ligneMouvement);
      },

      async relireBase() {
        // Une relecture en repli ou en échec laisse le blocage : le message d'incertitude est conservé.
        const r = await baseStore.getState().relire();
        if (r === 'ok') {
          set({ bloqueJusquaRelecture: false, messageIncertain: null, dernierResultat: null });
        }
      },
    };
  });
}

export const sortiesStore = creerSortiesStore();
export const useSorties = <T>(selecteur: (s: SortiesEtat) => T): T => sortiesStore(selecteur);
