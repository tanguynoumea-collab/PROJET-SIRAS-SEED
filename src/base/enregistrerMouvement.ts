// Enregistrement d'un mouvement typé ou d'une annulation dans TabMouvements (format v2).
// Ordre : contrôle sur la base à jour -> ajouterLignes -> depot.enregistrer -> depot.charger.
// `ajouterLignes` est le seul chemin d'écriture. Ni photo, ni journal db.
// Pas de journal : la reprise relit la base. L'appelant bloque la saisie sur une issue 'incertaine'
// tant que la base n'a pas été relue (un second clic créerait un doublon).
// Jamais d'écriture depuis une base en repli. Une relecture ratée après succès ne rend pas d'issue
// incertaine : le mouvement est écrit, la base sera relue (D-03).
import { serieDuJourLocal } from '../domaine/dates/serie';
import type { ValeurCellule } from '../domaine/modele/types';
import type { MouvementV2 } from '../domaine/modele/typesV2';
import {
  construireAnnulation,
  marquerAnnulationsMouvements,
} from '../domaine/mouvements/annulation';
import {
  controlerMouvement,
  type ProblemeMouvement,
  type SaisieMouvement,
} from '../domaine/mouvements/controlerMouvement';
import { calculerVue } from '../domaine/stock/vueLots';
import { ajouterLignes } from '../domaine/xlsx/ajouterLignes';
import { ErreurEcriture } from '../domaine/xlsx/cellules';
import { MESSAGE_FORMAT_ANCIEN } from '../domaine/xlsx/erreurs';
import { MESSAGE_VERROU } from './enregistrerFiche';
import { ErreurDepot, MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from './erreurs';
import type { BaseChargee, Depot } from './types';

export type DemandeMouvement =
  { type: 'mouvement'; saisie: SaisieMouvement } | { type: 'annulation'; ligneMouvement: number };

export type CodeRefusMouvement =
  | 'controle'
  | 'deja_annulee'
  | 'non_annulable'
  | 'mouvement_introuvable'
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
  | 'base_en_repli'
  | 'format_ancien';

export type IssueMouvement =
  | {
      type: 'enregistree';
      // null : le mouvement est écrit mais la relecture a échoué, la base est à relire (D-03).
      base: BaseChargee | null;
      ligne: number;
      identifiant: string;
      masseG: number;
      typeMouvement: string;
      annulation: boolean;
      retrouveeApresCoupure: boolean;
    }
  | {
      type: 'refusee';
      code: CodeRefusMouvement;
      message: string;
      problemes?: readonly ProblemeMouvement[];
      baseRelue?: BaseChargee;
    }
  | { type: 'incertaine'; message: string };

export interface DependancesMouvement {
  depot: Depot;
  base: BaseChargee;
  horloge: () => Date;
}

export const MESSAGE_MOUVEMENTS_EPUISES =
  "Toutes les lignes préparées des Mouvements sont remplies : demandez à Tanguy d'en ajouter.";
export const MESSAGE_DEJA_ANNULE = 'Ce mouvement est déjà annulé.';
export const MESSAGE_NON_ANNULABLE = 'Ce mouvement ne peut pas être annulé.';
export const MESSAGE_MOUVEMENT_INTROUVABLE = 'Ce mouvement est introuvable dans votre base.';
export const MESSAGE_BASE_CHANGEE_MOUVEMENT =
  'Votre base a changé entre-temps : vérifiez le stock affiché puis réessayez.';
export const MESSAGE_INTERROMPU_MOUVEMENT =
  "La connexion a été interrompue pendant l'enregistrement. Rechargez la base avant de saisir à nouveau : le mouvement sera retrouvé s'il a été écrit.";
export const MESSAGE_NON_ENREGISTRE =
  "La connexion a été interrompue : le mouvement n'a pas été enregistré. Réessayez.";

type Refus = Extract<IssueMouvement, { type: 'refusee' }>;
const texteDe = (v: ValeurCellule | undefined): string | null =>
  v !== undefined && v.type === 'texte' ? v.valeur : null;

/** Le mouvement relu à la ligne prévue porte-t-il exactement ce qui a été écrit ? */
function ligneConforme(
  m: MouvementV2 | undefined,
  valeurs: Record<string, ValeurCellule>,
): boolean {
  if (m === undefined) return false;
  const date = valeurs['Date'];
  const masse = valeurs['Masse (g)'];
  if (date?.type !== 'date' || masse?.type !== 'nombre') return false;
  return (
    m.identifiant === texteDe(valeurs['Identifiant']) &&
    m.date === date.serie &&
    m.typeMouvement === texteDe(valeurs['Type de mouvement']) &&
    m.porteSur === texteDe(valeurs['Porte sur']) &&
    m.masseG !== null &&
    Math.abs(m.masseG - masse.valeur) < 1e-9 &&
    (m.destination ?? null) === texteDe(valeurs['Destination / Chantier']) &&
    (m.remarques ?? null) === texteDe(valeurs['Remarques'])
  );
}

const refus = (code: CodeRefusMouvement, message: string, extra: Partial<Refus> = {}): Refus => ({
  type: 'refusee',
  code,
  message,
  ...extra,
});

const mouvementDe = (b: BaseChargee, ligne: number): MouvementV2 | undefined =>
  b.classeurV2?.mouvements.find((x) => x.ligne === ligne);

export async function enregistrerMouvement(
  demande: DemandeMouvement,
  deps: DependancesMouvement,
): Promise<IssueMouvement> {
  const { depot, base, horloge } = deps;
  if (base.repli) return refus('base_en_repli', MESSAGE_BASE_EN_REPLI);
  const v2 = base.classeurV2 ?? null;
  if (!v2) return refus('format_ancien', MESSAGE_FORMAT_ANCIEN);
  // Heure locale : le fuseau de la Nouvelle-Calédonie (UTC+11) décalerait la date en UTC.
  const aujourdhui = serieDuJourLocal(horloge());

  let valeurs: Record<string, ValeurCellule>;
  let identifiant: string;
  let masseG: number;
  let typeMouvement: string;
  let annulation: boolean;

  if (demande.type === 'mouvement') {
    const controle = controlerMouvement(demande.saisie, {
      vue: calculerVue(v2),
      listes: v2.listes,
      aujourdhui,
    });
    if (!controle.pret || controle.lot === null || controle.masseG === null) {
      const premiere = controle.problemes.find((p) => p.gravite === 'erreur');
      return refus('controle', premiere?.message ?? 'Le mouvement contient des erreurs.', {
        problemes: controle.problemes,
      });
    }
    valeurs = controle.valeurs;
    identifiant = controle.lot.lot.identifiant;
    masseG = controle.masseG;
    typeMouvement = demande.saisie.type;
    annulation = false;
  } else {
    const m = v2.mouvements.find((x) => x.ligne === demande.ligneMouvement);
    if (m === undefined) return refus('mouvement_introuvable', MESSAGE_MOUVEMENT_INTROUVABLE);
    const etat = marquerAnnulationsMouvements(v2.mouvements).get(demande.ligneMouvement);
    if (etat === 'annulee') return refus('deja_annulee', MESSAGE_DEJA_ANNULE);
    if (etat !== 'annulable') return refus('non_annulable', MESSAGE_NON_ANNULABLE);
    // Aucun contrôle de stock : l'annulation compense la ligne comptée (comme au cycle 1).
    valeurs = construireAnnulation(m, aujourdhui);
    identifiant = m.identifiant as string;
    masseG = -(m.masseG as number);
    typeMouvement = m.typeMouvement as string;
    annulation = true;
  }

  if (v2.premiereLigneLibre.TabMouvements === null) {
    return refus('lignes_epuisees', MESSAGE_MOUVEMENTS_EPUISES);
  }

  let octets: Uint8Array;
  let ligne: number;
  try {
    const ajout = await ajouterLignes(base.octets, [{ table: 'TabMouvements', valeurs }]);
    octets = ajout.bytes;
    const premiere = ajout.lignes.TabMouvements[0];
    if (premiere === undefined) return refus('integrite', 'La ligne écrite est introuvable.');
    ligne = premiere;
  } catch (e) {
    if (e instanceof ErreurEcriture) {
      if (e.code === 'lignes_epuisees') {
        return refus('lignes_epuisees', MESSAGE_MOUVEMENTS_EPUISES);
      }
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
          return refus('base_modifiee', MESSAGE_BASE_CHANGEE_MOUVEMENT);
        }
        return refus('base_modifiee', MESSAGE_BASE_CHANGEE_MOUVEMENT, { baseRelue });
      } catch {
        return refus('base_modifiee', MESSAGE_BASE_CHANGEE_MOUVEMENT);
      }
    }
    if (code === 'verrou_occupe') return refus('verrou_occupe', MESSAGE_VERROU);
    if (code === 'lecture_seule') return refus('lecture_seule', MESSAGES_DEPOT.lecture_seule);
    if (code === 'capacite_absente') {
      return refus('capacite_absente', MESSAGES_DEPOT.capacite_absente);
    }
    if (code === 'verification') return refus('integrite', MESSAGES_DEPOT.verification);
    // Échec avant set : rien n'est écrit. Seule l'issue inconnue oblige à relire (D-06).
    if (code !== 'issue_inconnue') return refus('injoignable', MESSAGE_NON_ENREGISTRE);
    // Accusé perdu : la base est relue pour savoir si la ligne a été écrite.
    let relu: BaseChargee;
    try {
      relu = await depot.charger();
    } catch {
      return { type: 'incertaine', message: MESSAGE_INTERROMPU_MOUVEMENT };
    }
    // Une base en repli ou non confirmée n'est jamais la base à jour : l'issue reste incertaine.
    if (relu.repli || !relu.confirmee) {
      return { type: 'incertaine', message: MESSAGE_INTERROMPU_MOUVEMENT };
    }
    if (relu.seq > base.seq && ligneConforme(mouvementDe(relu, ligne), valeurs)) {
      return {
        type: 'enregistree',
        base: relu,
        ligne,
        identifiant,
        masseG,
        typeMouvement,
        annulation,
        retrouveeApresCoupure: true,
      };
    }
    return refus('injoignable', MESSAGE_NON_ENREGISTRE, { baseRelue: relu });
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
    identifiant,
    masseG,
    typeMouvement,
    annulation,
    retrouveeApresCoupure: false,
  };
}
