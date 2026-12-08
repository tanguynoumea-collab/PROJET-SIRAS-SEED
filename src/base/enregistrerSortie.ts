// Enregistrement d'une sortie ou d'une annulation (ligne de rectification) dans TabSorties.
// Ordre : contrôle sur la base à jour -> ajouterLigne -> depot.enregistrer -> depot.charger.
// `ajouterLigne` est le seul chemin d'écriture. Ni photo, ni journal db.
// Pas de journal : la reprise relit la base. L'appelant bloque la saisie sur une issue 'incertaine'
// tant que la base n'a pas été relue (Pitfall 6 : un second clic créerait un doublon).
// Jamais d'écriture depuis une base en repli. Une relecture ratée après succès ne rend pas d'issue
// incertaine : la sortie est écrite, la base sera relue (D-03).
import { serieDuJourLocal } from '../domaine/dates/serie';
import { ENTETES_SORTIES } from '../domaine/modele/colonnes';
import type { Sortie, ValeurCellule } from '../domaine/modele/types';
import { indexerLots } from '../domaine/recherche/indexer';
import {
  controlerSortie,
  type ProblemeSortie,
  type SaisieSortie,
} from '../domaine/sorties/controlerSortie';
import { construireRectification, marquerAnnulations } from '../domaine/sorties/rectification';
import { valeursLigneSortie } from '../domaine/sorties/valeurs';
import { ajouterLigne } from '../domaine/xlsx/ajouterLigne';
import { ErreurEcriture } from '../domaine/xlsx/ecriture';
import { MESSAGE_VERROU } from './enregistrerFiche';
import { ErreurDepot, MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from './erreurs';
import type { BaseChargee, Depot } from './types';

export type DemandeSortie =
  { type: 'sortie'; saisie: SaisieSortie } | { type: 'annulation'; ligneSortie: number };

export type CodeRefusSortie =
  | 'controle'
  | 'deja_annulee'
  | 'non_annulable'
  | 'sortie_introuvable'
  | 'lignes_epuisees'
  | 'cellule_non_vide'
  | 'colonne_formule'
  | 'integrite'
  | 'relecture'
  | 'base_modifiee'
  | 'verrou_occupe'
  | 'lecture_seule'
  | 'capacite_absente'
  | 'injoignable'
  | 'base_en_repli';

export type IssueSortie =
  | {
      type: 'enregistree';
      // null : la sortie est écrite mais la relecture a échoué, la base est à relire (D-03).
      base: BaseChargee | null;
      ligne: number;
      numeroLot: string;
      poidsG: number;
      rectification: boolean;
      retrouveeApresCoupure: boolean;
    }
  | {
      type: 'refusee';
      code: CodeRefusSortie;
      message: string;
      problemes?: readonly ProblemeSortie[];
      baseRelue?: BaseChargee;
    }
  | { type: 'incertaine'; message: string };

export interface DependancesSortie {
  depot: Depot;
  base: BaseChargee;
  horloge: () => Date;
}

export const MESSAGE_SORTIES_EPUISEES =
  "Toutes les lignes préparées des Sorties sont remplies : demandez à Tanguy d'en ajouter.";
export const MESSAGE_DEJA_ANNULEE = 'Cette sortie est déjà annulée.';
export const MESSAGE_NON_ANNULABLE = 'Cette ligne ne peut pas être annulée.';
export const MESSAGE_SORTIE_INTROUVABLE = 'Cette sortie est introuvable dans votre base.';
export const MESSAGE_BASE_CHANGEE_SORTIE =
  'Votre base a changé entre-temps : vérifiez le stock affiché puis réessayez.';
export const MESSAGE_INTERROMPU_SORTIE =
  "La connexion a été interrompue pendant l'enregistrement. Rechargez la base avant de saisir à nouveau : la sortie sera retrouvée si elle a été écrite.";
export const MESSAGE_NON_ENREGISTREE =
  "La connexion a été interrompue : la sortie n'a pas été enregistrée. Réessayez.";

type Refus = Extract<IssueSortie, { type: 'refusee' }>;
const texteDe = (v: ValeurCellule | undefined): string | null =>
  v !== undefined && v.type === 'texte' ? v.valeur : null;

/** La sortie relue à la ligne prévue porte-t-elle exactement ce qui a été écrit ? */
function ligneConforme(s: Sortie | undefined, valeurs: Record<string, ValeurCellule>): boolean {
  if (s === undefined) return false;
  const date = valeurs[ENTETES_SORTIES.dateSortie];
  const poids = valeurs[ENTETES_SORTIES.poidsFourni];
  if (date?.type !== 'date' || poids?.type !== 'nombre') return false;
  return (
    s.numeroLot === texteDe(valeurs[ENTETES_SORTIES.numeroLot]) &&
    s.dateSortie === date.serie &&
    s.poidsFourniG !== null &&
    Math.abs(s.poidsFourniG - poids.valeur) < 1e-9 &&
    (s.destination ?? null) === texteDe(valeurs[ENTETES_SORTIES.destination]) &&
    (s.remarques ?? null) === texteDe(valeurs[ENTETES_SORTIES.remarques])
  );
}

const refus = (code: CodeRefusSortie, message: string, extra: Partial<Refus> = {}): Refus => ({
  type: 'refusee',
  code,
  message,
  ...extra,
});

const sortieDe = (b: BaseChargee, ligne: number): Sortie | undefined =>
  b.classeur.sorties.find((x) => x.ligne === ligne);

export async function enregistrerSortie(
  demande: DemandeSortie,
  deps: DependancesSortie,
): Promise<IssueSortie> {
  const { depot, base, horloge } = deps;
  if (base.repli) return refus('base_en_repli', MESSAGE_BASE_EN_REPLI);
  // Heure locale : le fuseau de la Nouvelle-Calédonie (UTC+11) décalerait la date en UTC.
  const aujourdhui = serieDuJourLocal(horloge());

  let valeurs: Record<string, ValeurCellule>;
  let numeroLot: string;
  let poidsG: number;
  let rectification: boolean;

  if (demande.type === 'sortie') {
    const controle = controlerSortie(demande.saisie, {
      classeur: base.classeur,
      index: indexerLots(base.classeur),
      aujourdhui,
    });
    if (!controle.pret || controle.lot === null || controle.poidsG === null) {
      const premiere = controle.problemes.find((p) => p.gravite === 'erreur');
      return refus('controle', premiere?.message ?? 'La sortie contient des erreurs.', {
        problemes: controle.problemes,
      });
    }
    valeurs = controle.valeurs;
    numeroLot = controle.lot.numeroLot;
    poidsG = controle.poidsG;
    rectification = false;
  } else {
    const s = base.classeur.sorties.find((x) => x.ligne === demande.ligneSortie);
    if (s === undefined) return refus('sortie_introuvable', MESSAGE_SORTIE_INTROUVABLE);
    const etat = marquerAnnulations(base.classeur.sorties).get(demande.ligneSortie);
    if (etat === 'annulee') return refus('deja_annulee', MESSAGE_DEJA_ANNULEE);
    if (etat !== 'annulable') return refus('non_annulable', MESSAGE_NON_ANNULABLE);
    // Aucun contrôle de stock ni de numéro en double : la rectification compense la ligne comptée.
    const l = construireRectification(s, aujourdhui);
    valeurs = valeursLigneSortie(l);
    numeroLot = l.numeroLot;
    poidsG = l.poidsG;
    rectification = true;
  }

  const ligneLibre = base.classeur.premiereLigneLibre.sorties;
  if (ligneLibre === null || ligneLibre > base.classeur.schemas.sorties.derniereLigne) {
    return refus('lignes_epuisees', MESSAGE_SORTIES_EPUISEES);
  }

  let octets: Uint8Array;
  let ligne: number;
  try {
    const ajout = await ajouterLigne(base.octets, 'TabSorties', valeurs);
    octets = ajout.bytes;
    ligne = ajout.ligne;
  } catch (e) {
    if (e instanceof ErreurEcriture) {
      if (e.code === 'lignes_epuisees') return refus('lignes_epuisees', MESSAGE_SORTIES_EPUISEES);
      if (
        e.code === 'cellule_non_vide' ||
        e.code === 'colonne_formule' ||
        e.code === 'integrite' ||
        e.code === 'relecture'
      ) {
        return refus(e.code, e.message);
      }
      return refus('controle', e.message);
    }
    throw e;
  }

  try {
    await depot.enregistrer(octets, { seqCharge: base.seq, origine: 'ecriture' });
  } catch (e) {
    const code = e instanceof ErreurDepot ? e.code : 'issue_inconnue';
    if (code === 'base_modifiee') {
      try {
        const baseRelue = await depot.charger();
        // D-02 (04.2) : une relecture non confirmée n'est jamais jointe comme base à jour.
        if (baseRelue.repli || !baseRelue.confirmee) {
          return refus('base_modifiee', MESSAGE_BASE_CHANGEE_SORTIE);
        }
        return refus('base_modifiee', MESSAGE_BASE_CHANGEE_SORTIE, { baseRelue });
      } catch {
        return refus('base_modifiee', MESSAGE_BASE_CHANGEE_SORTIE);
      }
    }
    if (code === 'verrou_occupe') return refus('verrou_occupe', MESSAGE_VERROU);
    if (code === 'lecture_seule') return refus('lecture_seule', MESSAGES_DEPOT.lecture_seule);
    if (code === 'capacite_absente') {
      return refus('capacite_absente', MESSAGES_DEPOT.capacite_absente);
    }
    if (code === 'verification') return refus('integrite', MESSAGES_DEPOT.verification);
    // Échec avant set : rien n'est écrit. Seule l'issue inconnue oblige à relire (D-06).
    if (code !== 'issue_inconnue') return refus('injoignable', MESSAGE_NON_ENREGISTREE);
    // Accusé perdu : la base est relue pour savoir si la ligne a été écrite.
    let relu: BaseChargee;
    try {
      relu = await depot.charger();
    } catch {
      return { type: 'incertaine', message: MESSAGE_INTERROMPU_SORTIE };
    }
    // Une base en repli ou non confirmée n'est jamais la base à jour : l'issue reste incertaine (D-02, 04.2).
    if (relu.repli || !relu.confirmee)
      return { type: 'incertaine', message: MESSAGE_INTERROMPU_SORTIE };
    if (relu.seq > base.seq && ligneConforme(sortieDe(relu, ligne), valeurs)) {
      return {
        type: 'enregistree',
        base: relu,
        ligne,
        numeroLot,
        poidsG,
        rectification,
        retrouveeApresCoupure: true,
      };
    }
    return refus('injoignable', MESSAGE_NON_ENREGISTREE, { baseRelue: relu });
  }

  let nouvelle: BaseChargee | null;
  try {
    const relue = await depot.charger();
    nouvelle = relue.repli || !relue.confirmee ? null : relue;
  } catch {
    nouvelle = null;
  }
  return {
    type: 'enregistree',
    base: nouvelle,
    ligne,
    numeroLot,
    poidsG,
    rectification,
    retrouveeApresCoupure: false,
  };
}
