// État de l'écran Sorties : formulaire, contrôle en direct, enregistrement et annulation sous verrou.
// Aucun affichage optimiste : la base affichée n'est remplacée que par la base relue par le dépôt.
// Toute relecture réussie de la base, d'où qu'elle vienne, lève le blocage d'incertitude (04.5 D-10).
import { create } from 'zustand';
import type { UseBoundStore, StoreApi } from 'zustand';
import { enregistrerSortie } from '../base/enregistrerSortie';
import { MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from '../base/erreurs';
import type { DemandeSortie, IssueSortie } from '../base/enregistrerSortie';
import { isoDepuisSerie, serieDepuisIso, serieDuJourLocal } from '../domaine/dates/serie';
import { controlerSortie } from '../domaine/sorties/controlerSortie';
import type { ResultatControleSortie, SaisieSortie } from '../domaine/sorties/controlerSortie';
import type { Plateforme } from '../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import { calculerDisponibilites } from './disponibilitesReception';
import type { Permission } from './disponibilitesReception';

export const MESSAGE_DEJA_EN_COURS = 'Un enregistrement est déjà en cours.';
export const MESSAGE_BASE_A_RELIRE = 'Relisez la base avant de continuer.';
const RAISON_BASE = "Votre base n'est pas encore ouverte.";

export interface FormulaireSortie {
  numeroLot: string;
  dateIso: string;
  poidsTexte: string;
  destination: string;
  destinationHorsListeConfirmee: boolean;
  remarque: string;
}

export type ResultatSortie =
  | { type: 'succes'; message: string; numeroLot: string; ligneSortie: number }
  | { type: 'refus'; message: string }
  | null;

export interface DependancesSorties {
  plateforme: Plateforme;
  horloge: () => Date;
}

export interface SortiesEtat {
  formulaire: FormulaireSortie;
  /** 'sortie' pendant un enregistrement, numéro de ligne pendant une annulation. */
  enregistrementEnCours: 'sortie' | number | null;
  bloqueJusquaRelecture: boolean;
  messageIncertain: string | null;
  dernierResultat: ResultatSortie;
  demarrer(deps: DependancesSorties): void;
  permission(): Permission;
  modifier(champs: Partial<FormulaireSortie>): void;
  preremplirLot(ligne: number): void;
  reinitialiser(): void;
  controler(): ResultatControleSortie | null;
  valider(): Promise<IssueSortie | null>;
  annuler(ligneSortie: number): Promise<IssueSortie | null>;
  relireBase(): Promise<void>;
}

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

function formulaireVide(horloge: () => Date, destination = ''): FormulaireSortie {
  return {
    numeroLot: '',
    dateIso: isoDepuisSerie(serieDuJourLocal(horloge())),
    poidsTexte: '',
    destination,
    destinationHorsListeConfirmee: false,
    remarque: '',
  };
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
      demande: DemandeSortie,
      cle: 'sortie' | number,
    ): Promise<IssueSortie | null> {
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
      let issue: IssueSortie | null = null;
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
          else issue = await enregistrerSortie(demande, { depot, base: etatAJour.base, horloge });
        }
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
        const message = issue.rectification
          ? `Sortie annulée : ${nombre.format(Math.abs(issue.poidsG))} g remis au lot ${issue.numeroLot}.${suffixe}`
          : `Sortie enregistrée : ${nombre.format(issue.poidsG)} g du lot ${issue.numeroLot}.${suffixe}`;
        if (!issue.rectification) get().reinitialiser();
        set({
          dernierResultat: {
            type: 'succes',
            message,
            numeroLot: issue.numeroLot,
            ligneSortie: issue.ligne,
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
        if (champs.destination !== undefined && champs.destination !== avant.destination) {
          suivant.destinationHorsListeConfirmee = champs.destinationHorsListeConfirmee ?? false;
        }
        set({ formulaire: suivant });
      },

      preremplirLot(ligne) {
        const etat = baseStore.getState().etat;
        if (etat.statut !== 'pret') return;
        const lot = etat.base.classeur.lots.find((l) => l.ligne === ligne);
        if (lot === undefined) return;
        set({
          formulaire: { ...get().formulaire, numeroLot: lot.numeroLot },
          dernierResultat: null,
        });
      },

      reinitialiser() {
        set({ formulaire: formulaireVide(horloge, get().formulaire.destination) });
      },

      controler() {
        const etat = baseStore.getState().etat;
        if (etat.statut !== 'pret') return null;
        const f = get().formulaire;
        return controlerSortie(
          {
            numeroLot: f.numeroLot,
            dateSerie: serieDepuisIso(f.dateIso),
            poidsTexte: f.poidsTexte,
            destination: f.destination,
            destinationHorsListeConfirmee: f.destinationHorsListeConfirmee,
            remarque: f.remarque,
          },
          {
            classeur: etat.base.classeur,
            index: etat.index,
            aujourdhui: serieDuJourLocal(horloge()),
          },
        );
      },

      valider() {
        const f = get().formulaire;
        const saisie: SaisieSortie = {
          numeroLot: f.numeroLot,
          dateSerie: serieDepuisIso(f.dateIso),
          poidsTexte: f.poidsTexte,
          destination: f.destination,
          destinationHorsListeConfirmee: f.destinationHorsListeConfirmee,
          remarque: f.remarque,
        };
        return executer({ type: 'sortie', saisie }, 'sortie');
      },

      annuler(ligneSortie) {
        return executer({ type: 'annulation', ligneSortie }, ligneSortie);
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
