// Cherche dans un texte (le rapport de recette) des valeurs sensibles : espèces, sites, clients, collecteurs.
// Ne rend jamais les valeurs trouvées, seulement leur nombre et les numéros de ligne du texte.
import { normaliserTexte } from '../../src/domaine/recherche/normaliser';

import type { Classeur } from '../../src/domaine/modele/types';

export const LONGUEUR_MIN = 4;

/** Toutes les valeurs de listes et de lignes d'un classeur susceptibles d'être des données de l'utilisatrice. */
export function valeursSensibles(c: Classeur): string[] {
  const valeurs: string[] = [
    ...c.listes.especes.map((e) => e.nomLatin),
    ...c.listes.sites,
    ...c.listes.clients,
    ...c.listes.collecteurs,
    ...c.listes.lieuxStockage,
    ...c.listes.destinations,
  ];
  for (const lot of c.lots) {
    for (const v of [lot.espece, lot.lieuCollecte, lot.client, lot.collecteur]) {
      if (v !== null) valeurs.push(v);
    }
  }
  for (const s of c.sorties) {
    if (s.destination !== null) valeurs.push(s.destination);
  }
  return valeurs;
}

export interface ResultatAnonymat {
  /** Nombre de valeurs distinctes retrouvées. */
  nombre: number;
  /** Numéros de ligne (à partir de 1) portant au moins une valeur. */
  lignes: number[];
}

export function chercherValeursSensibles(
  texte: string,
  valeurs: Iterable<string>,
): ResultatAnonymat {
  const distinctes = new Set<string>();
  for (const v of valeurs) {
    const n = normaliserTexte(v);
    if (n.length >= LONGUEUR_MIN) distinctes.add(n);
  }
  const lignesTexte = texte.split(/\r\n|\r|\n/).map(normaliserTexte);
  const trouvees = new Set<string>();
  const lignes: number[] = [];
  lignesTexte.forEach((ligne, i) => {
    let touchee = false;
    for (const v of distinctes) {
      if (ligne.includes(v)) {
        trouvees.add(v);
        touchee = true;
      }
    }
    if (touchee) lignes.push(i + 1);
  });
  return { nombre: trouvees.size, lignes };
}
