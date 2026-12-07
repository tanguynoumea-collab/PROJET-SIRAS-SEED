// Cherche dans un texte (le rapport de recette) des valeurs sensibles : espèces, sites, clients, collecteurs.
// Ne rend jamais les valeurs trouvées, seulement leur nombre et les numéros de ligne du texte.
import { normaliserTexte } from '../../src/domaine/recherche/normaliser';

export const LONGUEUR_MIN = 4;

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
