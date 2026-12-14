// État du panneau de geste de la fiche du lot : ouverture, formulaire, contrôle en direct,
// enregistrement sous le verrou 'geste'. Calqué sur sortiesStore.
// Aucun affichage optimiste : la base affichée n'est remplacée que par la base relue par le dépôt.
// Toute relecture réussie de la base, d'où qu'elle vienne, lève le blocage d'incertitude.
import { create } from 'zustand';
import type { UseBoundStore, StoreApi } from 'zustand';
import { enregistrerGeste } from '../base/enregistrerGeste';
import type { DemandeGeste, IssueGeste } from '../base/enregistrerGeste';
import { MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from '../base/erreurs';
import { isoDepuisSerie, serieDepuisIso, serieDuJourLocal } from '../domaine/dates/serie';
import { controlerAnnulationCloture } from '../domaine/gestes/controlerAnnulationCloture';
import { controlerCloture } from '../domaine/gestes/controlerCloture';
import { controlerTest } from '../domaine/gestes/controlerTest';
import { controlerTri } from '../domaine/gestes/controlerTri';
import type { ClotureSaisie, ContexteGeste, ResultatGeste } from '../domaine/gestes/types';
import type { Plateforme } from '../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import { calculerDisponibilites } from './disponibilitesReception';
import type { Permission } from './disponibilitesReception';
import { MESSAGE_BASE_A_RELIRE, MESSAGE_DEJA_EN_COURS } from './sortiesStore';

export const MESSAGE_CONFIRMER_ANNULATION = "Confirmez l'annulation de la clôture.";
const RAISON_BASE = "Votre base n'est pas encore ouverte.";

export type TypeGesteOuvert = 'tri' | 'masse_triee' | 'cloture' | 'annulation_cloture' | 'test';

export interface FormulaireGeste {
  masseTexte: string;
  dateIso: string;
  cloture: ClotureSaisie | '';
  motif: string;
  destination: string;
  typeTest: 'comptage' | 'germination' | '';
  valeurTexte: string;
  confirmation: boolean;
}

export type ResultatGesteAffiche = {
  type: 'succes' | 'refus';
  message: string;
  ligne: number;
} | null;

export interface DependancesGeste {
  plateforme: Plateforme;
  horloge: () => Date;
}

export interface GesteEtat {
  geste: { type: TypeGesteOuvert; ligne: number } | null;
  formulaire: FormulaireGeste;
  enregistrementEnCours: boolean;
  bloqueJusquaRelecture: boolean;
  messageIncertain: string | null;
  dernierResultat: ResultatGesteAffiche;
  demarrer(deps: DependancesGeste): void;
  permission(): Permission;
  ouvrir(type: TypeGesteOuvert, ligne: number): void;
  fermer(): void;
  modifier(champs: Partial<FormulaireGeste>): void;
  controler(): ResultatGeste | null;
  valider(): Promise<IssueGeste | null>;
  relireBase(): Promise<void>;
}

function formulaireVide(horloge: () => Date): FormulaireGeste {
  return {
    masseTexte: '',
    dateIso: isoDepuisSerie(serieDuJourLocal(horloge())),
    cloture: '',
    motif: '',
    destination: '',
    typeTest: 'comptage',
    valeurTexte: '',
    confirmation: false,
  };
}

/** Détail court d'une exception, pour un message affiché (07.1 D-06). */
function detailCourt(e: unknown): string {
  const brut = (e instanceof Error ? e.message : String(e)).replace(/[.]+$/, '');
  return brut.length > 120 ? `${brut.slice(0, 120)}…` : brut;
}

export function creerGesteStore(): UseBoundStore<StoreApi<GesteEtat>> {
  let deps: DependancesGeste | null = null;
  let desabonner: (() => void) | null = null;
  const horloge = (): Date => (deps === null ? new Date() : deps.horloge());

  return create<GesteEtat>((set, get) => {
    const refusLocal = (message: string): null => {
      const ligne = get().geste?.ligne ?? -1;
      set({ dernierResultat: { type: 'refus', message, ligne } });
      return null;
    };

    /** Identifiant exact du lot du geste ouvert, ou null (pas de base prête, lot disparu). */
    function contexte(): { lot: string; ctx: ContexteGeste } | null {
      const { geste } = get();
      const etat = baseStore.getState().etat;
      if (geste === null || etat.statut !== 'pret' || !etat.vue) return null;
      const calcule = etat.vue.parLigne.get(geste.ligne);
      if (calcule === undefined) return null;
      return {
        lot: calcule.lot.identifiant,
        ctx: {
          vue: etat.vue,
          listes: etat.base.classeurV2.listes,
          aujourdhui: serieDuJourLocal(horloge()),
        },
      };
    }

    function demandeDepuis(lot: string): DemandeGeste | null {
      const { geste, formulaire: f } = get();
      if (geste === null) return null;
      const dateSerie = serieDepuisIso(f.dateIso);
      switch (geste.type) {
        case 'tri':
        case 'masse_triee':
          return { type: geste.type, saisie: { lot, masseTexte: f.masseTexte, dateSerie } };
        case 'cloture':
          return {
            type: 'cloture',
            saisie: {
              lot,
              cloture: f.cloture,
              motif: f.motif,
              destination: f.destination,
              dateSerie,
            },
          };
        case 'annulation_cloture':
          return { type: 'annulation_cloture', saisie: { lot, dateSerie } };
        case 'test':
          return {
            type: 'test',
            saisie: { lot, type: f.typeTest, dateSerie, valeurTexte: f.valeurTexte },
          };
      }
    }

    async function executer(demande: DemandeGeste, ligne: number): Promise<IssueGeste | null> {
      if (get().bloqueJusquaRelecture) return refusLocal(MESSAGE_BASE_A_RELIRE);
      if (get().enregistrementEnCours) return refusLocal(MESSAGE_DEJA_EN_COURS);
      const permission = get().permission();
      const { etat, depot } = baseStore.getState();
      if (!permission.permis || etat.statut !== 'pret' || depot === null) {
        return refusLocal(permission.raison ?? RAISON_BASE);
      }
      if (!baseStore.getState().prendreEcriture('geste')) {
        return refusLocal(MESSAGE_ECRITURE_EN_COURS);
      }
      set({ enregistrementEnCours: true });
      let issue: IssueGeste | null = null;
      let refusAvantEcriture: string | null = null;
      try {
        // Jamais d'écriture sans avoir relu la base, ni depuis une base en repli.
        const ajour = await baseStore.getState().assurerBaseAJour();
        if (ajour === 'repli') refusAvantEcriture = MESSAGE_BASE_EN_REPLI;
        else if (ajour === 'echec') refusAvantEcriture = MESSAGES_DEPOT.injoignable;
        else {
          const etatAJour = baseStore.getState().etat;
          if (etatAJour.statut !== 'pret') refusAvantEcriture = RAISON_BASE;
          else
            issue = await enregistrerGeste(demande, {
              depot,
              base: etatAJour.base,
              horloge,
            });
        }
      } catch (e) {
        // 07.1 D-06 : une exception de préparation (classeur illisible, bug) devient un refus affiché.
        refusAvantEcriture = `Le geste n'a pas pu être préparé : ${detailCourt(e)}. Réessayez.`;
      } finally {
        set({ enregistrementEnCours: false });
        baseStore.getState().libererEcriture('geste');
      }

      if (issue === null) return refusLocal(refusAvantEcriture ?? RAISON_BASE);

      if (issue.type === 'enregistree') {
        if (issue.base !== null) baseStore.getState().remplacer(issue.base);
        else baseStore.getState().marquerARelire();
        const message =
          issue.message +
          (issue.retrouveeApresCoupure ? ' (retrouvé après une coupure)' : '') +
          (issue.base === null ? ' La base affichée sera relue avant le prochain geste.' : '');
        set({ geste: null, dernierResultat: { type: 'succes', message, ligne } });
      } else if (issue.type === 'refusee') {
        if (issue.baseRelue !== undefined) baseStore.getState().remplacer(issue.baseRelue);
        set({ dernierResultat: { type: 'refus', message: issue.message, ligne } });
      } else {
        // Une issue incertaine oblige à relire la base avant tout nouveau geste.
        baseStore.getState().marquerARelire();
        set({
          bloqueJusquaRelecture: true,
          messageIncertain: issue.message,
          dernierResultat: { type: 'refus', message: issue.message, ligne },
        });
      }
      return issue;
    }

    return {
      geste: null,
      formulaire: formulaireVide(horloge),
      enregistrementEnCours: false,
      bloqueJusquaRelecture: false,
      messageIncertain: null,
      dernierResultat: null,

      demarrer(d) {
        deps = d;
        set({ formulaire: formulaireVide(horloge) });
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

      ouvrir(type, ligne) {
        set({
          geste: { type, ligne },
          formulaire: formulaireVide(horloge),
          dernierResultat: null,
        });
      },

      fermer() {
        if (get().enregistrementEnCours) return;
        set({ geste: null });
      },

      modifier(champs) {
        const avant = get().formulaire;
        const suivant: FormulaireGeste = { ...avant, ...champs };
        if (champs.cloture !== undefined && champs.cloture !== avant.cloture) {
          suivant.motif = champs.motif ?? '';
          suivant.destination = champs.destination ?? '';
        }
        if (champs.confirmation === undefined) suivant.confirmation = false;
        set({ formulaire: suivant });
      },

      controler() {
        const c = contexte();
        const { geste, formulaire: f } = get();
        if (c === null || geste === null) return null;
        const dateSerie = serieDepuisIso(f.dateIso);
        switch (geste.type) {
          case 'tri':
          case 'masse_triee':
            return controlerTri({ lot: c.lot, masseTexte: f.masseTexte, dateSerie }, c.ctx);
          case 'cloture':
            return controlerCloture(
              {
                lot: c.lot,
                cloture: f.cloture,
                motif: f.motif,
                destination: f.destination,
                dateSerie,
              },
              c.ctx,
            );
          case 'annulation_cloture':
            return controlerAnnulationCloture({ lot: c.lot, dateSerie }, c.ctx);
          case 'test':
            return controlerTest(
              { lot: c.lot, type: f.typeTest, dateSerie, valeurTexte: f.valeurTexte },
              c.ctx,
            );
        }
      },

      valider() {
        const { geste, formulaire } = get();
        const c = contexte();
        if (geste === null || c === null) return Promise.resolve(refusLocal(RAISON_BASE));
        if (geste.type === 'annulation_cloture' && !formulaire.confirmation) {
          return Promise.resolve(refusLocal(MESSAGE_CONFIRMER_ANNULATION));
        }
        const demande = demandeDepuis(c.lot);
        if (demande === null) return Promise.resolve(refusLocal(RAISON_BASE));
        return executer(demande, geste.ligne);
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

export const gesteStore = creerGesteStore();
export const useGeste = <T>(selecteur: (s: GesteEtat) => T): T => gesteStore(selecteur);
