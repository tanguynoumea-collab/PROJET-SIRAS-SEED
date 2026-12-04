import type { IndexLots, LigneLot } from './indexer';
import { normaliserTexte } from './normaliser';

const estAnnee = (j: string): boolean => {
  if (!/^[0-9]{4}$/.test(j)) return false;
  const n = Number(j);
  return n >= 1990 && n <= 2100;
};

export function rechercher(index: IndexLots, requete: string): readonly LigneLot[] {
  const q = normaliserTexte(requete);
  if (q === '') return index.lignes;
  if (estAnnee(q)) {
    const n = Number(q);
    return index.lignes.filter((l) => l.annees.has(n));
  }
  if (/^[0-9]+([ ][0-9]+)*$/.test(q)) {
    const chiffres = q.replace(/[ ]/g, '');
    if (/^[0-9]{3,6}$/.test(chiffres))
      return index.lignes.filter((l) => l.numeroLot.startsWith(chiffres));
  }
  const jetons = q.split(' ');
  return index.lignes.filter((l) =>
    jetons.every((j) => (estAnnee(j) ? l.annees.has(Number(j)) : l.haystack.includes(j))),
  );
}
