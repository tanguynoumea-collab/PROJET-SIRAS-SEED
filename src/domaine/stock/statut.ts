// Règles partagées du format v2 (D-08) : référence de la parité avec Excel.
//
// Contrat : le filtrage par lot (comparaison sans casse via cleIdentifiant) est fait par
// l'appelant, avec indexerParIdentifiant ; ces fonctions reçoivent les lignes d'un seul lot.

/** Arrondi d'Excel (ROUND) : loin de zéro, sans -0, insensible au bruit flottant. */
export function arrondir(x: number, decimales: number): number {
  const f = 10 ** decimales;
  const signe = x < 0 ? -1 : 1;
  const r = (signe * Math.round(Number((Math.abs(x) * f).toPrecision(15)))) / f;
  return r === 0 ? 0 : r;
}

export const arrondir3 = (x: number): number => arrondir(x, 3);

export interface MouvementPourStock {
  identifiant: string | null;
  porteSur: string | null;
  masseG: number | null;
}

/** Restant trié : masse triée moins les mouvements « trié » du lot ; null si la masse triée est vide. */
export function calculerRestantV2(
  masseTrieeG: number | null,
  mouvementsDuLot: readonly MouvementPourStock[],
): number | null {
  if (masseTrieeG === null) return null;
  let somme = 0;
  for (const m of mouvementsDuLot) {
    if (m.masseG !== null && m.porteSur?.toLowerCase() === 'trié') somme += m.masseG;
  }
  return arrondir3(masseTrieeG - somme);
}

export interface EntreeStatutV2 {
  masseBruteG: number | null;
  masseTrieeG: number | null;
  cloture: string | null;
  clotureAnnulee: number | string | null;
  restantG: number | null;
}

/** Statut calculé. Aucun trim : Excel teste <>"". */
export function calculerStatutV2(e: EntreeStatutV2): string {
  const cloturee = e.cloture !== null && e.cloture !== '';
  const annulee = e.clotureAnnulee !== null && e.clotureAnnulee !== '';
  if (cloturee && !annulee) return e.cloture as string;
  if (e.masseTrieeG === null && e.masseBruteG === null) return 'Masse inconnue';
  if (e.masseTrieeG === null) return 'À trier';
  if (e.restantG === null || e.restantG <= 0) return 'Épuisé';
  return 'Disponible';
}

export interface TestPourDernier {
  identifiant: string | null;
  date: number | null;
  type: string | null;
  valeur: number | null;
}

/**
 * Dernier test d'un type : date maximale parmi les lignes datées à valeur non vide, première
 * ligne en cas d'ex æquo ; sinon première ligne non datée à valeur.
 */
export function dernierTest(
  testsDuLot: readonly TestPourDernier[],
  type: 'comptage' | 'germination',
): { date: number | null; valeur: number } | null {
  const candidats: { date: number | null; valeur: number }[] = [];
  for (const t of testsDuLot) {
    if (t.type?.toLowerCase() === type && t.valeur !== null) {
      candidats.push({ date: t.date, valeur: t.valeur });
    }
  }
  if (candidats.length === 0) return null;
  const dates = candidats.map((c) => c.date).filter((d): d is number => d !== null);
  if (dates.length === 0) return { date: null, valeur: candidats[0]!.valeur };
  const max = Math.max(...dates);
  return { date: max, valeur: candidats.find((c) => c.date === max)!.valeur };
}

/** Graines disponibles : restant (au moins 0) fois graines par gramme, arrondi à l'entier. */
export function grainesDisponibles(
  restantG: number | null,
  grainesParGramme: number | null,
): number | null {
  if (restantG === null || grainesParGramme === null) return null;
  return arrondir(Math.max(0, restantG) * grainesParGramme, 0);
}
