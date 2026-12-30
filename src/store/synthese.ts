// Synthèse de la base vivante, calculée une fois par base et par jour local (D-06).
import type { SerieExcel } from '../domaine/modele/types';
import type { AttributsEspece } from '../domaine/modele/typesV2';
import { calculerSynthese } from '../domaine/stock/syntheseStock';
import type { Synthese } from '../domaine/stock/syntheseTypes';
import type { VueBase } from '../domaine/stock/vueLots';
import { useEtatBase } from './baseStore';
import { useJourLocal } from './jourLocal';

/** Une seule entrée : rien ne s'accumule au fil des écritures. */
let dernier: { vue: VueBase; jour: SerieExcel; synthese: Synthese } | null = null;

/**
 * La clé (vue, jour) suffit : les attributs viennent du même classeur que la vue, ils ne changent
 * jamais sans qu'une nouvelle vue soit créée.
 */
export function obtenirSynthese(
  vue: VueBase,
  attributs: readonly AttributsEspece[],
  jour: SerieExcel,
): Synthese {
  if (dernier !== null && dernier.vue === vue && dernier.jour === jour) return dernier.synthese;
  const synthese = calculerSynthese(vue, attributs, jour);
  dernier = { vue, jour, synthese };
  return synthese;
}

/** null tant que la base n'est pas prête. */
export function useSynthese(): Synthese | null {
  const etat = useEtatBase();
  const jour = useJourLocal();
  if (etat.statut !== 'pret') return null;
  return obtenirSynthese(etat.vue, etat.base.classeurV2.attributsEspeces, jour);
}
