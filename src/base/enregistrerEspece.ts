// Enregistrement d'une fiche espèce (D-09, D-10).
// Ordre : base en repli refusée -> modifierEspece sur la base ouverte -> confirmerEcriture
// (depot.enregistrer, accusé perdu, relecture), la queue partagée avec les lots. Aucun renvoi
// automatique : après un accusé perdu, seule la base relue dit si la modification a été écrite.
import type { CleAttribut } from '../domaine/especes/attributs';
import {
  memeAttribut,
  modificationRetrouvee,
  type ChampModifie,
  type ModificationEspece,
} from '../domaine/especes/modification';
import type { AttributsEspece } from '../domaine/modele/typesV2';
import { ErreurEcriture } from '../domaine/xlsx/cellules';
import { MESSAGE_VALEUR_CHANGEE, modifierEspece } from '../domaine/xlsx/modifierEspece';
import { confirmerEcriture } from './confirmerEcriture';
import {
  MESSAGE_BASE_EN_REPLI,
  refusDepuisErreurEcriture,
  type ProfilRefusEcriture,
} from './erreurs';
import type { BaseChargee, Depot } from './types';

export type CodeRefusEspece =
  | 'controle'
  | 'valeur_changee'
  | 'ligne_introuvable'
  | 'colonne_formule'
  | 'cellule_introuvable'
  | 'integrite'
  | 'relecture'
  | 'base_modifiee'
  | 'verrou_occupe'
  | 'lecture_seule'
  | 'capacite_absente'
  | 'injoignable'
  | 'base_en_repli';

export type IssueEspece =
  | {
      type: 'enregistree';
      // null : la modification est écrite mais la relecture a échoué, la base est à relire (D-03).
      base: BaseChargee | null;
      ligne: number;
      retrouveeApresCoupure: boolean;
      message: string;
    }
  | { type: 'refusee'; code: CodeRefusEspece; message: string; baseRelue?: BaseChargee }
  | { type: 'incertaine'; message: string };

export const MESSAGE_ESPECE_ENREGISTREE = 'Attributs enregistrés';
export const MESSAGE_INTERROMPU_ESPECE =
  "La connexion a été interrompue pendant l'enregistrement. Relisez la base avant une nouvelle modification : la modification sera retrouvée si elle a été écrite.";
export const MESSAGE_BASE_CHANGEE_ESPECE =
  "Votre base a changé entre-temps : vérifiez la fiche de l'espèce puis réessayez.";
export const MESSAGE_NON_ENREGISTRE_ESPECE =
  "La connexion a été interrompue : la modification n'a pas été enregistrée. Réessayez.";
export const MESSAGE_ESPECE_DEPLACEE =
  "L'espèce n'est plus à cette ligne du classeur : la modification n'a pas été enregistrée. Retrouvez-la depuis le tableau de bord.";
export const MESSAGE_CASE_INTROUVABLE_ESPECE =
  'Une case attendue manque sur la ligne de cette espèce : le classeur a été modifié dans Excel, demandez à Tanguy.';

const PROFIL_ESPECE: ProfilRefusEcriture<
  | 'precondition_echouee'
  | 'cellule_introuvable'
  | 'ligne_introuvable'
  | 'colonne_formule'
  | 'integrite'
  | 'relecture'
> = {
  // modifierEspece n'ajoute jamais de ligne.
  lignesEpuisees: (e) => e.message,
  celluleIntrouvable: MESSAGE_CASE_INTROUVABLE_ESPECE,
  codesExposes: new Set([
    'precondition_echouee',
    'ligne_introuvable',
    'colonne_formule',
    'integrite',
    'relecture',
  ]),
};

type Refus = Extract<IssueEspece, { type: 'refusee' }>;
const refus = (code: CodeRefusEspece, message: string, baseRelue?: BaseChargee): Refus => ({
  type: 'refusee',
  code,
  message,
  ...(baseRelue === undefined ? {} : { baseRelue }),
});

/** L'espèce de la modification, si elle est toujours à sa ligne dans la base relue. */
function especeRelue(relue: BaseChargee, m: ModificationEspece): AttributsEspece | undefined {
  const espece = relue.classeurV2.attributsEspeces.find((a) => a.ligne === m.ligne);
  return espece?.code === m.code && espece.espece === m.espece ? espece : undefined;
}

/** Chaque champ porte-t-il encore la valeur lue à l'ouverture (D-10) ? */
function valeursIntactes(espece: AttributsEspece, m: ModificationEspece): boolean {
  return (Object.entries(m.champs) as [CleAttribut, ChampModifie][]).every(([cle, champ]) =>
    memeAttribut(champ.avant, espece[cle]),
  );
}

export async function enregistrerEspece(
  m: ModificationEspece,
  deps: { depot: Depot; base: BaseChargee },
): Promise<IssueEspece> {
  const { depot, base } = deps;
  if (base.repli) return refus('base_en_repli', MESSAGE_BASE_EN_REPLI);

  let octets: Uint8Array;
  try {
    octets = (await modifierEspece(base.octets, m)).bytes;
  } catch (err) {
    if (!(err instanceof ErreurEcriture)) throw err;
    const r = refusDepuisErreurEcriture(err, PROFIL_ESPECE);
    return r.code === 'precondition_echouee'
      ? refus('valeur_changee', MESSAGE_VALEUR_CHANGEE)
      : refus(r.code, r.message);
  }

  const issue = await confirmerEcriture(octets, {
    depot,
    base,
    messages: {
      baseChangee: MESSAGE_BASE_CHANGEE_ESPECE,
      nonEnregistre: MESSAGE_NON_ENREGISTRE_ESPECE,
    },
    ecritureRetrouvee: (relu) => modificationRetrouvee(relu.classeurV2.attributsEspeces, m),
  });

  // `injoignable` avec une base relue = accusé perdu, modification non retrouvée. Deux versions de
  // plus ou davantage : elle a pu être écrite puis recouverte, rien ne prouve qu'elle a échoué.
  const recouverte =
    issue.type === 'refusee' &&
    issue.code === 'injoignable' &&
    issue.baseRelue !== undefined &&
    issue.baseRelue.seq > base.seq + 1;
  if (issue.type === 'incertaine' || recouverte) {
    return { type: 'incertaine', message: MESSAGE_INTERROMPU_ESPECE };
  }
  if (issue.type === 'refusee') {
    // Base changée ailleurs : le conflit porte sur la fiche elle-même, ou sur autre chose.
    const { code, baseRelue } = issue;
    if (code === 'base_modifiee' && baseRelue !== undefined) {
      const espece = especeRelue(baseRelue, m);
      if (espece === undefined) {
        return refus('ligne_introuvable', MESSAGE_ESPECE_DEPLACEE, baseRelue);
      }
      if (!valeursIntactes(espece, m)) {
        return refus('valeur_changee', MESSAGE_VALEUR_CHANGEE, baseRelue);
      }
    }
    return refus(code, issue.message, baseRelue);
  }
  return {
    type: 'enregistree',
    base: issue.base,
    ligne: m.ligne,
    retrouveeApresCoupure: issue.retrouveeApresCoupure,
    message: MESSAGE_ESPECE_ENREGISTREE,
  };
}
