import type { CodeErreurEcriture, ErreurEcriture } from '../domaine/xlsx/cellules';
import { MESSAGE_FORMAT_ANCIEN } from '../domaine/xlsx/erreurs';

export type CodeErreurDepot =
  | 'capacite_absente'
  | 'injoignable'
  | 'verrou_occupe'
  | 'base_modifiee'
  | 'verification'
  | 'annexe_absente'
  | 'annexe_illisible'
  | 'base_introuvable'
  | 'lecture_seule'
  | 'amorcage_en_cours'
  | 'restauration_refusee'
  | 'issue_inconnue'
  | 'version_illisible'
  // Levé par le dépôt à partir de 06-12 (D-25) ; jamais traité comme une corruption.
  | 'format_ancien';

export const MESSAGES_DEPOT: Record<CodeErreurDepot, string> = {
  capacite_absente: "Le stockage de l'app n'est pas disponible : votre base ne peut pas s'ouvrir.",
  injoignable: 'Impossible de joindre votre base. Vérifiez la connexion puis réessayez.',
  verrou_occupe: 'Un autre onglet enregistre : réessayez dans un instant.',
  base_modifiee: 'Votre base a changé dans un autre onglet : rechargez la page.',
  verification: "L'enregistrement n'a pas pu être vérifié : votre base précédente est intacte.",
  annexe_absente: 'Base préparée introuvable : demandez à Tanguy de vous la renvoyer.',
  annexe_illisible: 'Le fichier de base reçu est abîmé : redemandez-le à Tanguy.',
  base_introuvable: 'Votre base est introuvable.',
  lecture_seule:
    'Cette app est en lecture seule pour vous : seule sa propriétaire peut modifier la base.',
  amorcage_en_cours:
    "Votre base s'installe dans un autre onglet : patientez puis rechargez la page.",
  restauration_refusee: 'Ce fichier ne peut pas servir de secours.',
  issue_inconnue:
    "La connexion a été coupée au moment d'enregistrer : on ne sait pas encore si c'est fait. Relisez la base avant de recommencer.",
  version_illisible: "Cette version n'a pas pu être relue : elle est abîmée ou n'existe plus.",
  format_ancien: MESSAGE_FORMAT_ANCIEN,
};

export const MESSAGE_BASE_EN_REPLI =
  "Votre base est en lecture seule : sa dernière version n'a pas pu être lue. Rien ne peut être enregistré tant que vous n'avez pas choisi quoi faire dans le bandeau en haut de l'écran.";

export class ErreurDepot extends Error {
  readonly code: CodeErreurDepot;
  constructor(code: CodeErreurDepot, message?: string, options?: { cause?: unknown }) {
    super(message ?? MESSAGES_DEPOT[code], options);
    this.name = 'ErreurDepot';
    this.code = code;
  }
}

export const MESSAGE_VERROU = MESSAGES_DEPOT.verrou_occupe;

export const MESSAGE_LIGNES_EPUISEES =
  "Toutes les lignes préparées du Stock sont remplies : demandez à Tanguy d'en ajouter.";
export const MESSAGE_TESTS_EPUISES =
  "Toutes les lignes préparées des Tests sont remplies : demandez à Tanguy d'en ajouter.";
export const MESSAGE_MOUVEMENTS_EPUISES =
  "Toutes les lignes préparées des Mouvements sont remplies : demandez à Tanguy d'en ajouter.";
export const MESSAGE_CELLULE_INTROUVABLE =
  'Une cellule attendue manque sur la ligne de ce lot : le classeur a été modifié dans Excel, demandez à Tanguy.';

/** Codes que la traduction peut rendre : les autres codes d'écriture deviennent « controle ». */
export type CodeRefusEcriture =
  | Extract<
      CodeErreurEcriture,
      | 'lignes_epuisees'
      | 'cellule_non_vide'
      | 'precondition_echouee'
      | 'cellule_introuvable'
      | 'colonne_formule'
      | 'integrite'
      | 'relecture'
      | 'ligne_introuvable'
      | 'identifiant_ambigu'
    >
  | 'controle';

/**
 * Règles propres à chaque enregistrement pour traduire une erreur d'écriture en refus.
 * C = les codes que cet enregistrement peut rendre (hors « controle »), pour que son type de refus
 * reste étroit.
 */
export interface ProfilRefusEcriture<C extends CodeRefusEcriture = CodeRefusEcriture> {
  /** Message rendu quand les lignes préparées d'une table sont épuisées. */
  lignesEpuisees: (e: ErreurEcriture) => string;
  /** Gestes : message de cellule_non_vide et precondition_echouee (code conservé). */
  dejaFait?: string;
  /** Gestes : message de cellule_introuvable (code conservé). */
  celluleIntrouvable?: string;
  /** Codes rendus tels quels avec le message de l'erreur ; les autres deviennent « controle ». */
  codesExposes: ReadonlySet<C>;
}

export interface RefusEcriture<C extends CodeRefusEcriture = CodeRefusEcriture> {
  code: C | 'controle';
  message: string;
}

/**
 * Seule traduction ErreurEcriture vers refus : exhaustive sur CodeErreurEcriture.
 * Les codes lignes_epuisees, cellule_non_vide, precondition_echouee et cellule_introuvable
 * n'apparaissent dans le résultat que si le profil les prévoit (C les contient alors).
 */
export function refusDepuisErreurEcriture<C extends CodeRefusEcriture>(
  e: ErreurEcriture,
  p: ProfilRefusEcriture<C>,
): RefusEcriture<C> {
  const code: CodeErreurEcriture = e.code;
  const rendre = (
    c: Exclude<CodeRefusEcriture, 'controle'>,
    message: string,
  ): RefusEcriture<C> => ({
    code: c as C,
    message,
  });
  const expose = (c: Exclude<CodeRefusEcriture, 'controle'>): RefusEcriture<C> =>
    (p.codesExposes as ReadonlySet<CodeRefusEcriture>).has(c)
      ? rendre(c, e.message)
      : { code: 'controle', message: e.message };
  switch (code) {
    case 'lignes_epuisees':
      return rendre(code, p.lignesEpuisees(e));
    case 'cellule_non_vide':
    case 'precondition_echouee':
      return p.dejaFait !== undefined ? rendre(code, p.dejaFait) : expose(code);
    case 'cellule_introuvable':
      return p.celluleIntrouvable !== undefined ? rendre(code, p.celluleIntrouvable) : expose(code);
    case 'colonne_formule':
    case 'integrite':
    case 'relecture':
    case 'ligne_introuvable':
    case 'identifiant_ambigu':
      return expose(code);
    case 'colonne_non_saisissable':
    case 'colonne_inconnue':
    case 'desaccord_colonnes':
    case 'occurrences_multiples':
    case 'valeur_invalide':
    case 'colonne_non_completable':
      return { code: 'controle', message: e.message };
    default: {
      const _exhaustif: never = code;
      return _exhaustif;
    }
  }
}
