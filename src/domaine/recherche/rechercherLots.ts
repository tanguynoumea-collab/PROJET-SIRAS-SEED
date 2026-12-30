// Recherche des lots du format v2, au-dessus du filtre du Stock. Même algorithme que `rechercher` (v1).
import type { LotCalcule } from '../stock/vueLots';
import { normaliserTexte } from './normaliser';

const estAnnee = (j: string): boolean => {
  if (!/^[0-9]{4}$/.test(j)) return false;
  const n = Number(j);
  return n >= 1990 && n <= 2100;
};

/** L'ordre reçu est gardé ; requête vide : le tableau reçu. */
export function rechercherLots(
  lots: readonly LotCalcule[],
  requete: string,
): readonly LotCalcule[] {
  const q = normaliserTexte(requete);
  if (q === '') return lots;
  if (estAnnee(q)) {
    const n = Number(q);
    return lots.filter((l) => l.annees.has(n));
  }
  if (/^[0-9]+([ ][0-9]+)*$/.test(q)) {
    const chiffres = q.replace(/[ ]/g, '');
    if (/^[0-9]{3,6}$/.test(chiffres)) {
      return lots.filter((l) => (l.lot.numeroLot ?? '').startsWith(chiffres));
    }
  }
  const jetons = q.split(' ');
  return lots.filter((l) =>
    jetons.every((j) => (estAnnee(j) ? l.annees.has(Number(j)) : l.haystack.includes(j))),
  );
}
