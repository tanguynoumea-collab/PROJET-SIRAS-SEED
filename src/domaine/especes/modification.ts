// Contrat d'une modification d'espèce (D-03, D-04, D-09) : comparaisons exactes, partagées par
// l'écriture, la relecture et l'interface. Module pur, sans React ni zip.
import type { ValeurCellule } from '../modele/types';
import type { Attribut, AttributsEspece } from '../modele/typesV2';
import { ErreurEcriture, nettoyerTexte } from '../xlsx/cellules';
import type { CleAttribut } from './attributs';

export type AttributEspece = Attribut<string> | Attribut<number>;

/** `apres: null` = vider la cellule. */
export interface ChampModifie {
  avant: AttributEspece;
  apres: ValeurCellule | null;
}

/** Ligne, code et nom identifient l'espèce ; `avant` est la valeur lue à l'ouverture (D-03). */
export interface ModificationEspece {
  ligne: number;
  code: string | null;
  espece: string;
  champs: Readonly<Partial<Record<CleAttribut, ChampModifie>>>;
}

export function memeAttribut(a: AttributEspece, b: AttributEspece): boolean {
  if (a.etat === 'non_renseigne') return b.etat === 'non_renseigne';
  if (a.etat === 'illisible') {
    return b.etat === 'illisible' && a.texte === b.texte && a.formule === b.formule;
  }
  if (b.etat !== 'renseigne') return false;
  if (typeof a.valeur === 'number' && typeof b.valeur === 'number') {
    return Math.abs(a.valeur - b.valeur) <= 1e-9;
  }
  return a.valeur === b.valeur;
}

/** L'attribut que la relecture doit porter une fois `apres` écrit. */
export function attributApres(apres: ValeurCellule | null): AttributEspece {
  if (apres === null) return { etat: 'non_renseigne' };
  switch (apres.type) {
    case 'texte':
      return { etat: 'renseigne', valeur: nettoyerTexte(apres.valeur) };
    case 'nombre':
      return { etat: 'renseigne', valeur: apres.valeur };
    case 'date':
      throw new ErreurEcriture('valeur_invalide', 'Un attribut d’espèce n’est jamais une date.');
  }
}

export function estFormule(a: AttributEspece): boolean {
  return a.etat === 'illisible' && a.formule === true;
}

/** Après un accusé perdu : la base relue porte-t-elle exactement cette modification (D-09) ? */
export function modificationRetrouvee(
  attributs: readonly AttributsEspece[],
  m: ModificationEspece,
): boolean {
  const relue = attributs.find((a) => a.ligne === m.ligne);
  if (relue === undefined || relue.code !== m.code || relue.espece !== m.espece) return false;
  return (Object.entries(m.champs) as [CleAttribut, ChampModifie][]).every(([cle, champ]) =>
    memeAttribut(relue[cle], attributApres(champ.apres)),
  );
}
