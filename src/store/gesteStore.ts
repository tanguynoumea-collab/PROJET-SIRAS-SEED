// État du panneau de geste de la fiche du lot : ouverture, formulaire, contrôle en direct,
// enregistrement sous le verrou 'geste'. Calqué sur sortiesStore.
// Aucun affichage optimiste : la base affichée n'est remplacée que par la base relue par le dépôt.
// Toute relecture réussie de la base, d'où qu'elle vienne, lève le blocage d'incertitude.
import { create } from 'zustand';
import type { UseBoundStore, StoreApi } from 'zustand';
import { enregistrerGeste } from '../base/enregistrerGeste';
import type { IssueGeste } from '../base/enregistrerGeste';
import type { DemandeGeste } from '../domaine/gestes/demande';
import { isoDepuisSerie, serieDepuisIso, serieDuJourLocal } from '../domaine/dates/serie';
import { controlerDemande } from '../domaine/gestes/demande';
import type { ClotureSaisie, ContexteGeste, ResultatGeste } from '../domaine/gestes/types';
import type { Plateforme } from '../plateforme/types';
import { baseStore } from './baseStore';
import type { ResultatRelecture } from './baseStore';
import { calculerDisponibilites } from './disponibilites';
import type { Permission } from './disponibilites';
import { abonnerLeveeBlocage, executerEcriture } from './executerEcriture';
import { MESSAGE_BASE_A_RELIRE, RAISON_BASE } from './messages';

export const MESSAGE_CONFIRMER_ANNULATION = "Confirmez l'annulation de la clôture.";
export const MESSAGE_LOT_DEPLACE =
  "Ce lot n'est plus à la même place dans la base. Abandonnez la saisie, puis rouvrez sa fiche.";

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

export interface DependancesGesteStore {
  plateforme: Plateforme;
  horloge: () => Date;
}

export interface GesteEtat {
  geste: { type: TypeGesteOuvert; ligne: number } | null;
  /** Identifiant du lot à l'ouverture : la ligne peut porter un autre lot après une relecture. */
  lotGeste: string | null;
  formulaire: FormulaireGeste;
  enregistrementEnCours: boolean;
  bloqueJusquaRelecture: boolean;
  messageIncertain: string | null;
  dernierResultat: ResultatGesteAffiche;
  demarrer(deps: DependancesGesteStore): void;
  permission(): Permission;
  ouvrir(type: TypeGesteOuvert, ligne: number): void;
  /** « Annuler » : ferme le geste, sauf pendant une écriture. */
  fermer(): void;
  /** Changement de fiche : ferme, sauf écriture en cours ou refus en attente. */
  quitter(): void;
  /** Geste explicite : ferme et efface le résultat, sauf écriture en cours ou issue incertaine. */
  abandonner(): void;
  modifier(champs: Partial<FormulaireGeste>): void;
  controler(): ResultatGeste | null;
  valider(): Promise<IssueGeste | null>;
  relireBase(): Promise<ResultatRelecture>;
}

/** Un geste refusé, ou à l'issue incertaine, que l'utilisatrice n'a pas encore repris. */
export function gesteEnAttente(s: Pick<GesteEtat, 'geste' | 'dernierResultat'>): boolean {
  return (
    s.geste !== null &&
    s.dernierResultat?.type === 'refus' &&
    s.dernierResultat.ligne === s.geste.ligne
  );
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

export function creerGesteStore(): UseBoundStore<StoreApi<GesteEtat>> {
  let deps: DependancesGesteStore | null = null;
  let desabonner: (() => void) | null = null;
  const horloge = (): Date => (deps === null ? new Date() : deps.horloge());

  return create<GesteEtat>((set, get) => {
    const refusLocal = (message: string, fin: Partial<GesteEtat> = {}): null => {
      const ligne = get().geste?.ligne ?? -1;
      set({ ...fin, dernierResultat: { type: 'refus', message, ligne } });
      return null;
    };

    /** Le lot du geste ouvert, ou null : base non prête, ou ligne qui ne porte plus ce lot. */
    function contexte(): { lot: string; ctx: ContexteGeste } | null {
      const { geste, lotGeste } = get();
      const etat = baseStore.getState().etat;
      if (geste === null || etat.statut !== 'pret' || !etat.vue) return null;
      const calcule = etat.vue.parLigne.get(geste.ligne);
      if (calcule === undefined || calcule.lot.identifiant !== lotGeste) return null;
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

    async function executer(
      demande: DemandeGeste,
      ligne: number,
      lot: string,
    ): Promise<IssueGeste | null> {
      let prise = false;
      const r = await executerEcriture<IssueGeste>({
        cle: 'geste',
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
        ecrire: async (base, depot) => {
          // La base vient d'être relue : la ligne doit porter encore le lot du geste.
          const present = base.classeurV2.lots.find((l) => l.ligne === ligne);
          if (present?.identifiant !== lot) {
            return { type: 'refusee', code: 'ligne_introuvable', message: MESSAGE_LOT_DEPLACE };
          }
          return enregistrerGeste(demande, { depot, base, horloge });
        },
        messageErreurInattendue: (detail) =>
          `Le geste n'a pas pu être préparé : ${detail}. Réessayez.`,
        surIncertaine: (issue) =>
          set({
            enregistrementEnCours: false,
            bloqueJusquaRelecture: true,
            messageIncertain: issue.message,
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
          (issue.base === null ? ' La base affichée sera relue avant le prochain geste.' : '');
        set({
          ...fin,
          geste: null,
          lotGeste: null,
          dernierResultat: { type: 'succes', message, ligne },
        });
      } else if (issue.type === 'refusee') {
        set({ ...fin, dernierResultat: { type: 'refus', message: issue.message, ligne } });
      }
      return issue;
    }

    return {
      geste: null,
      lotGeste: null,
      formulaire: formulaireVide(horloge),
      enregistrementEnCours: false,
      bloqueJusquaRelecture: false,
      messageIncertain: null,
      dernierResultat: null,

      demarrer(d) {
        deps = d;
        set({ formulaire: formulaireVide(horloge) });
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

      ouvrir(type, ligne) {
        const s = get();
        if (s.enregistrementEnCours || baseStore.getState().ecritureEnCours !== null) return;
        // Un geste refusé attend : en ouvrir un autre le jetterait (10.1 D-04).
        if (gesteEnAttente(s)) return;
        const etat = baseStore.getState().etat;
        const lot = etat.statut === 'pret' ? etat.vue?.parLigne.get(ligne)?.lot : undefined;
        set({
          geste: { type, ligne },
          lotGeste: lot?.identifiant ?? null,
          formulaire: formulaireVide(horloge),
          dernierResultat: null,
        });
      },

      fermer() {
        if (get().enregistrementEnCours) return;
        set({ geste: null, lotGeste: null });
      },

      quitter() {
        if (gesteEnAttente(get())) return;
        get().fermer();
      },

      abandonner() {
        const s = get();
        if (s.enregistrementEnCours || s.bloqueJusquaRelecture) return;
        set({ geste: null, lotGeste: null, dernierResultat: null });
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
        if (c === null) return null;
        const demande = demandeDepuis(c.lot);
        return demande === null ? null : controlerDemande(demande, c.ctx);
      },

      valider() {
        const { geste, formulaire } = get();
        if (geste === null || baseStore.getState().etat.statut !== 'pret') {
          return Promise.resolve(refusLocal(RAISON_BASE));
        }
        const c = contexte();
        if (c === null) return Promise.resolve(refusLocal(MESSAGE_LOT_DEPLACE));
        if (geste.type === 'annulation_cloture' && !formulaire.confirmation) {
          return Promise.resolve(refusLocal(MESSAGE_CONFIRMER_ANNULATION));
        }
        const demande = demandeDepuis(c.lot);
        if (demande === null) return Promise.resolve(refusLocal(RAISON_BASE));
        return executer(demande, geste.ligne, c.lot);
      },

      async relireBase() {
        const r = await baseStore.getState().relire();
        if (r === 'ok') {
          set({ bloqueJusquaRelecture: false, messageIncertain: null, dernierResultat: null });
        }
        return r;
      },
    };
  });
}

export const gesteStore = creerGesteStore();
export const useGeste = <T>(selecteur: (s: GesteEtat) => T): T => gesteStore(selecteur);
