// Relecture après un accusé perdu : l'écriture a-t-elle eu lieu ? Une seule règle de comparaison,
// celle de l'écriture (valeurRelueConforme). ARCH-101, 07.1 D-01.
import { tableV2 } from '../modele/colonnesV2';
import type { ValeurCellule } from '../modele/types';
import { CHAMP_DE_CLE, type ClasseurV2, type NomTableV2 } from '../modele/typesV2';
import { valeurRelueConforme } from './operation';
import type { ValeurLue } from './tables';

export interface LigneAttendue {
  table: NomTableV2;
  ligne: number | undefined;
  valeurs: Readonly<Record<string, ValeurCellule>>;
}

export interface EcritureAttendue {
  /** Cellules complétées sur une ligne existante de TabStock : seules les colonnes écrites sont comparées. */
  completion: { ligne: number; valeurs: Readonly<Record<string, ValeurCellule>> } | null;
  /** Lignes ajoutées : colonnes écrites conformes, autres colonnes de saisie vides. */
  ajouts: readonly LigneAttendue[];
}

const valeurLue = (enregistrement: object, champ: string): ValeurLue | undefined => {
  const v = (enregistrement as Record<string, unknown>)[champ];
  return v === null || v === undefined ? undefined : (v as ValeurLue);
};

/**
 * Une ligne relue porte-t-elle ces valeurs ?
 * - completion : seules les colonnes écrites sont comparées ;
 * - ajout : en plus, toute autre colonne de saisie est vide ;
 * - fiche (07.3 D-01) : comme ajout, sauf les colonnes `completable` de la spécification, que
 *   les gestes (tri, clôture, annulation) remplissent après l'écriture de la fiche.
 */
export function ligneRelueConforme(
  table: NomTableV2,
  enregistrement: object | undefined,
  valeurs: Readonly<Record<string, ValeurCellule>>,
  mode: 'completion' | 'fiche' | 'ajout',
): boolean {
  if (enregistrement === undefined) return false;
  const colonnes = tableV2(table).colonnes;
  const champs = CHAMP_DE_CLE[table];
  for (const [entete, v] of Object.entries(valeurs)) {
    const col = colonnes.find((c) => c.entete === entete);
    const champ = col === undefined ? undefined : champs[col.cle];
    if (champ === undefined) return false;
    if (!valeurRelueConforme(valeurLue(enregistrement, champ), v)) return false;
  }
  if (mode !== 'completion') {
    for (const col of colonnes) {
      if (col.role !== 'saisie' || col.entete in valeurs) continue;
      // 07.3 D-01 : en mode fiche, les colonnes que les gestes complètent (spécification) sont ignorées.
      if (mode === 'fiche' && col.completable === true) continue;
      const champ = champs[col.cle];
      if (champ === undefined) continue;
      const lue = valeurLue(enregistrement, champ);
      if (lue !== undefined && lue !== '') return false;
    }
  }
  return true;
}

export function ecritureRetrouvee(relu: ClasseurV2, attendu: EcritureAttendue): boolean {
  if (attendu.completion !== null) {
    const { ligne, valeurs } = attendu.completion;
    const lot = relu.lots.find((l) => l.ligne === ligne);
    if (!ligneRelueConforme('TabStock', lot, valeurs, 'completion')) return false;
  }
  for (const a of attendu.ajouts) {
    if (a.ligne === undefined) return false;
    const liste: readonly { ligne: number }[] =
      a.table === 'TabStock'
        ? relu.lots
        : a.table === 'TabMouvements'
          ? relu.mouvements
          : relu.tests;
    const enregistrement = liste.find((x) => x.ligne === a.ligne);
    if (!ligneRelueConforme(a.table, enregistrement, a.valeurs, 'ajout')) return false;
  }
  return true;
}
