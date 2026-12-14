// Complétion d'une ligne de lot existante : localisation par identifiant et préconditions.
// Fonctions pures, sans zip : les valeurs viennent d'une lecture du classeur.
import { ENTETES_V2 } from '../modele/colonnesV2';
import type { ValeurCellule } from '../modele/types';
import { cleIdentifiant } from '../stock/identifiant';
import { ErreurEcriture } from './cellules';
import type { LigneLue } from './tables';

/** `null` : la cellule doit être vide ; `'rempli'` : elle doit porter une valeur. */
export type ValeurAttendue = null | 'rempli';

export interface CompletionLigne {
  table: 'TabStock';
  identifiant: string;
  ligneAttendue: number;
  attendu: Readonly<Record<string, ValeurAttendue>>;
  valeurs: Readonly<Record<string, ValeurCellule>>;
}

export const MESSAGE_LOT_CHANGE = 'Ce lot a changé entre-temps : relisez la base puis réessayez.';

/** Retrouve la ligne du lot : une seule correspondance, à la ligne attendue. */
export function localiserLigneParIdentifiant(
  lignes: readonly LigneLue[],
  identifiant: string,
  ligneAttendue: number,
): LigneLue {
  const cle = cleIdentifiant(identifiant);
  const trouvees = lignes.filter((l) => {
    const v = l.valeurs[ENTETES_V2.TabStock.identifiant];
    return typeof v === 'string' && cleIdentifiant(v) === cle;
  });
  const premiere = trouvees[0];
  if (premiere === undefined) {
    throw new ErreurEcriture(
      'ligne_introuvable',
      `Le lot ${identifiant} est introuvable dans la base.`,
    );
  }
  if (trouvees.length > 1) {
    throw new ErreurEcriture(
      'identifiant_ambigu',
      `L'identifiant ${identifiant} est porté par plusieurs lots : le geste est refusé.`,
    );
  }
  if (premiere.ligne !== ligneAttendue) {
    throw new ErreurEcriture(
      'ligne_introuvable',
      `Le lot ${identifiant} a changé de ligne : relisez la base.`,
    );
  }
  return premiere;
}

/** Vide au sens d'Excel : aucun trim (Excel teste <>""). */
const estVide = (v: unknown): boolean => v === null || v === undefined || v === '';

export function verifierAttendu(
  ligne: LigneLue,
  attendu: Readonly<Record<string, ValeurAttendue>>,
): void {
  for (const [entete, att] of Object.entries(attendu)) {
    const vide = estVide(ligne.valeurs[entete]);
    if (att === null ? !vide : vide) {
      throw new ErreurEcriture('precondition_echouee', MESSAGE_LOT_CHANGE);
    }
  }
}
