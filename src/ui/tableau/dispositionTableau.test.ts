import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Garde de texte sur cartesDroite.css : la largeur ne se teste pas au rendu (pas de moteur CSS en jsdom).
const css = readFileSync('src/ui/tableau/cartesDroite.css', 'utf8');

function regle(selecteur: string): string {
  const motif = new RegExp(`(?:^|[}\\n])${selecteur.replace('.', '[.]')}[ ]*[{][^}]*[}]`);
  const m = motif.exec(css);
  if (m === null) throw new Error(`Règle introuvable : ${selecteur}`);
  return m[0];
}

describe("largeur de l'histogramme (D-30)", () => {
  it('chaque colonne fait 24 px au moins', () => {
    expect(regle('.histo')).toContain('grid-auto-columns: minmax(24px, 1fr)');
  });

  it('sous 640 px, le graphique empiète de var(--esp-3) de chaque côté de sa carte', () => {
    expect(css).toMatch(
      /@media [(]max-width: 639px[)]\s*[{]\s*[.]histo-defilement\s*[{]\s*margin-inline: calc[(]-1 [*] var[(]--esp-3[)][)];\s*[}]/,
    );
  });

  it('au-delà de 13 colonnes, le graphique défile', () => {
    expect(regle('.histo-defilement')).toContain('overflow-x: auto');
  });
});
