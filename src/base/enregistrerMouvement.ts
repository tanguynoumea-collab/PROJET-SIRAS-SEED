// Enregistrement d'un mouvement typé ou d'une annulation dans TabMouvements (format v2).
// Ordre : contrôle sur la base à jour -> ajouterLignes -> depot.enregistrer -> depot.charger.
// `ajouterLignes` est le seul chemin d'écriture. Ni photo, ni journal db.
// Pas de journal : la reprise relit la base. L'appelant bloque la saisie sur une issue 'incertaine'
// tant que la base n'a pas été relue (un second clic créerait un doublon).
// Jamais d'écriture depuis une base en repli. Une relecture ratée après succès ne rend pas d'issue
// incertaine : le mouvement est écrit, la base sera relue (D-03).
import { serieDuJourLocal } from '../domaine/dates/serie';
import type { ValeurCellule } from '../domaine/modele/types';
import {
  construireAnnulation,
  marquerAnnulationsMouvements,
  memeMouvement,
  type MouvementAffiche,
} from '../domaine/mouvements/annulation';
import {
  controlerMouvement,
  type ProblemeMouvement,
  type SaisieMouvement,
} from '../domaine/mouvements/controlerMouvement';
import { calculerVue } from '../domaine/stock/vueLots';
import { ajouterLignes } from '../domaine/xlsx/ajouterLignes';
import { ErreurEcriture } from '../domaine/xlsx/cellules';
import { ecritureRetrouvee } from '../domaine/xlsx/ecritureRetrouvee';
import { confirmerEcriture } from './confirmerEcriture';
import {
  MESSAGE_BASE_EN_REPLI,
  MESSAGE_MOUVEMENTS_EPUISES,
  refusDepuisErreurEcriture,
  type ProfilRefusEcriture,
} from './erreurs';
import type { BaseChargee, Depot } from './types';

export type DemandeMouvement =
  | { type: 'mouvement'; saisie: SaisieMouvement }
  // Le mouvement affiché, jamais sa seule ligne : la base a pu être réordonnée (10.1 D-14).
  | { type: 'annulation'; mouvement: MouvementAffiche };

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
  | 'base_en_repli';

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

export { MESSAGE_MOUVEMENTS_EPUISES } from './erreurs';
const PROFIL_MOUVEMENT: ProfilRefusEcriture<
  'lignes_epuisees' | 'cellule_non_vide' | 'colonne_formule' | 'integrite' | 'relecture'
> = {
  lignesEpuisees: () => MESSAGE_MOUVEMENTS_EPUISES,
  codesExposes: new Set(['cellule_non_vide', 'colonne_formule', 'integrite', 'relecture']),
};
export const MESSAGE_DEJA_ANNULE = 'Ce mouvement est déjà annulé.';
export const MESSAGE_NON_ANNULABLE = 'Ce mouvement ne peut pas être annulé.';
export const MESSAGE_MOUVEMENT_DEPLACE =
  'Ce mouvement a changé de place dans la base. Vérifiez la liste avant de recommencer.';
export const MESSAGE_BASE_CHANGEE_MOUVEMENT =
  'Votre base a changé entre-temps : vérifiez le stock affiché puis réessayez.';
export const MESSAGE_INTERROMPU_MOUVEMENT =
  "La connexion a été interrompue pendant l'enregistrement. Rechargez la base avant de saisir à nouveau : le mouvement sera retrouvé s'il a été écrit.";
export const MESSAGE_NON_ENREGISTRE =
  "La connexion a été interrompue : le mouvement n'a pas été enregistré. Réessayez.";

type Refus = Extract<IssueMouvement, { type: 'refusee' }>;
const refus = (code: CodeRefusMouvement, message: string, extra: Partial<Refus> = {}): Refus => ({
  type: 'refusee',
  code,
  message,
  ...extra,
});

export async function enregistrerMouvement(
  demande: DemandeMouvement,
  deps: DependancesMouvement,
): Promise<IssueMouvement> {
  const { depot, base, horloge } = deps;
  if (base.repli) return refus('base_en_repli', MESSAGE_BASE_EN_REPLI);
  const v2 = base.classeurV2;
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
      const premiere =
        controle.problemes.find((p) => p.gravite === 'erreur') ??
        controle.problemes.find((p) => p.code === 'mouvement_en_double');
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
    const m = v2.mouvements.find((x) => x.ligne === demande.mouvement.ligne);
    // Avant tout autre refus, qui parlerait sinon d'un autre mouvement (10.1 D-14).
    // Jamais après l'écriture : refuser alors ferait croire que l'annulation n'est pas écrite.
    if (m === undefined || !memeMouvement(m, demande.mouvement)) {
      return refus('mouvement_introuvable', MESSAGE_MOUVEMENT_DEPLACE);
    }
    const etat = marquerAnnulationsMouvements(v2.mouvements).get(m.ligne);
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
      const r = refusDepuisErreurEcriture(e, PROFIL_MOUVEMENT);
      return refus(r.code, r.message);
    }
    throw e;
  }

  const issue = await confirmerEcriture(octets, {
    depot,
    base,
    messages: {
      baseChangee: MESSAGE_BASE_CHANGEE_MOUVEMENT,
      nonEnregistre: MESSAGE_NON_ENREGISTRE,
    },
    ecritureRetrouvee: (relu) =>
      ecritureRetrouvee(relu.classeurV2, {
        completion: null,
        ajouts: [{ table: 'TabMouvements', ligne, valeurs }],
      }),
  });
  if (issue.type === 'incertaine') {
    return { type: 'incertaine', message: MESSAGE_INTERROMPU_MOUVEMENT };
  }
  if (issue.type === 'refusee') {
    return refus(issue.code, issue.message, issue.baseRelue ? { baseRelue: issue.baseRelue } : {});
  }
  return {
    type: 'enregistree',
    base: issue.base,
    ligne,
    identifiant,
    masseG,
    typeMouvement,
    annulation,
    retrouveeApresCoupure: issue.retrouveeApresCoupure,
  };
}
