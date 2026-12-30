// Exécuteur d'écriture commun aux stores de gestes, de sorties et d'espèces (07.1 D-26).
// L'invariant n'est écrit qu'ici : jamais d'écriture sans base relue, ni depuis une base en repli,
// jamais deux écritures à la fois (état du store puis verrou d'onglet), blocage après issue incertaine.
// Aucun affichage optimiste : la base affichée n'est remplacée que par la base relue par le dépôt.
import { MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from '../base/erreurs';
import type { BaseChargee, Depot } from '../base/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import type { DetenteurEcriture } from './baseStore';
import { MESSAGE_BASE_A_RELIRE, MESSAGE_DEJA_EN_COURS, RAISON_BASE } from './messages';

/** Forme commune des issues d'écriture des gestes, des mouvements et des espèces. */
export type IssueEcriture =
  | { type: 'enregistree'; base: BaseChargee | null }
  | { type: 'refusee'; baseRelue?: BaseChargee }
  | { type: 'incertaine'; message: string };

export interface OptionsExecution<I extends IssueEcriture> {
  /** Clé du verrou d'onglet. */
  cle: DetenteurEcriture;
  permission: () => { permis: boolean; raison?: string | null };
  bloque: () => boolean;
  enCours: () => boolean;
  poserEnCours: (enCours: boolean) => void;
  ecrire: (base: BaseChargee, depot: Depot) => Promise<I>;
  /** Message affiché quand la préparation lève une exception (07.1 D-06). */
  messageErreurInattendue: (detail: string) => string;
  /** Appelée après `marquerARelire`, sur une issue incertaine. */
  surIncertaine?: (issue: Extract<I, { type: 'incertaine' }>) => void;
}

export type ResultatExecution<I> =
  { type: 'refus_local'; message: string } | { type: 'issue'; issue: I };

/** Détail court d'une exception, pour un message affiché (07.1 D-06). */
function detailCourt(e: unknown): string {
  const brut = (e instanceof Error ? e.message : String(e)).replace(/[.]+$/, '');
  return brut.length > 120 ? `${brut.slice(0, 120)}…` : brut;
}

/** Remplace la base affichée par la base relue, ou la marque à relire. */
export function appliquerIssueALaBase(issue: IssueEcriture): void {
  const base = baseStore.getState();
  if (issue.type === 'enregistree') {
    if (issue.base !== null) base.remplacer(issue.base);
    else base.marquerARelire();
  } else if (issue.type === 'refusee') {
    if (issue.baseRelue !== undefined) base.remplacer(issue.baseRelue);
  } else {
    // Une issue incertaine oblige à relire la base avant toute nouvelle écriture.
    base.marquerARelire();
  }
}

const refus = (message: string): { type: 'refus_local'; message: string } => ({
  type: 'refus_local',
  message,
});

export async function executerEcriture<I extends IssueEcriture>(
  o: OptionsExecution<I>,
): Promise<ResultatExecution<I>> {
  if (o.bloque()) return refus(MESSAGE_BASE_A_RELIRE);
  if (o.enCours()) return refus(MESSAGE_DEJA_EN_COURS);
  const permission = o.permission();
  const { etat, depot } = baseStore.getState();
  if (!permission.permis || etat.statut !== 'pret' || depot === null) {
    return refus(permission.raison ?? RAISON_BASE);
  }
  if (!baseStore.getState().prendreEcriture(o.cle)) return refus(MESSAGE_ECRITURE_EN_COURS);
  o.poserEnCours(true);
  let issue: I | null = null;
  let refusAvantEcriture: string | null = null;
  try {
    // Jamais d'écriture sans avoir relu la base, ni depuis une base en repli.
    const ajour = await baseStore.getState().assurerBaseAJour();
    if (ajour === 'repli') refusAvantEcriture = MESSAGE_BASE_EN_REPLI;
    else if (ajour === 'echec') refusAvantEcriture = MESSAGES_DEPOT.injoignable;
    else {
      const etatAJour = baseStore.getState().etat;
      if (etatAJour.statut !== 'pret') refusAvantEcriture = RAISON_BASE;
      else issue = await o.ecrire(etatAJour.base, depot);
    }
  } catch (e) {
    // 07.1 D-06 : une exception de préparation (classeur illisible, bug) devient un refus affiché.
    refusAvantEcriture = o.messageErreurInattendue(detailCourt(e));
  } finally {
    o.poserEnCours(false);
    baseStore.getState().libererEcriture(o.cle);
  }

  if (issue === null) return refus(refusAvantEcriture ?? RAISON_BASE);
  appliquerIssueALaBase(issue);
  if (issue.type === 'incertaine') {
    o.surIncertaine?.(issue as Extract<I, { type: 'incertaine' }>);
  }
  return { type: 'issue', issue };
}

/**
 * Toute relecture réussie de la base, d'où qu'elle vienne, lève le blocage d'incertitude (04.5 D-10).
 * Rend la fonction de désabonnement.
 */
export function abonnerLeveeBlocage(bloque: () => boolean, lever: () => void): () => void {
  return baseStore.subscribe((s, avant) => {
    if (s.relectures === avant.relectures || !bloque()) return;
    lever();
  });
}
