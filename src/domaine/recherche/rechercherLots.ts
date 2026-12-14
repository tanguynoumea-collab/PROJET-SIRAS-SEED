// Recherche des lots du format v2, avec filtre de statut. Même algorithme que `rechercher` (v1).
import type { LotCalcule, VueBase } from '../stock/vueLots';
import { normaliserTexte } from './normaliser';

const estAnnee = (j: string): boolean => {
  if (!/^[0-9]{4}$/.test(j)) return false;
  const n = Number(j);
  return n >= 1990 && n <= 2100;
};

export function rechercherLots(
  vue: VueBase,
  requete: string,
  filtreStatut: string | null,
): readonly LotCalcule[] {
  const base = filtreStatut === null ? vue.lots : vue.lots.filter((l) => l.statut === filtreStatut);
  const q = normaliserTexte(requete);
  if (q === '') return base;
  if (estAnnee(q)) {
    const n = Number(q);
    return base.filter((l) => l.annees.has(n));
  }
  if (/^[0-9]+([ ][0-9]+)*$/.test(q)) {
    const chiffres = q.replace(/[ ]/g, '');
    if (/^[0-9]{3,6}$/.test(chiffres)) {
      return base.filter((l) => (l.lot.numeroLot ?? '').startsWith(chiffres));
    }
  }
  const jetons = q.split(' ');
  return base.filter((l) =>
    jetons.every((j) => (estAnnee(j) ? l.annees.has(Number(j)) : l.haystack.includes(j))),
  );
}
