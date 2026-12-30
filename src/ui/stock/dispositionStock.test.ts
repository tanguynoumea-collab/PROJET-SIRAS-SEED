import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Garde de texte sur stock.css : la disposition ne se teste pas au rendu (pas de moteur CSS en jsdom).
const css = readFileSync('src/ui/stock/stock.css', 'utf8');

function regle(selecteur: string): string {
  const motif = new RegExp(`(?:^|[}\\n])${selecteur.replace('.', '[.]')}[ ]*[{][^}]*[}]`);
  const m = motif.exec(css);
  if (m === null) throw new Error(`Règle introuvable : ${selecteur}`);
  return m[0];
}

describe('disposition du Stock (DR2-B1, DR2-B4)', () => {
  it('le tampon est dans le flux, jamais en position absolue', () => {
    expect(regle('.tampon')).not.toContain('position: absolute');
  });

  it("l'en-tête de l'étiquette passe à la ligne quand la place manque", () => {
    expect(regle('.etiquette-tete')).toContain('flex-wrap: wrap');
  });

  it('la grille à quatre colonnes de la ligne de lot est inchangée hors média', () => {
    expect(regle('.lot-ligne')).toContain(
      'grid-template-columns: max-content minmax(0, 1fr) max-content max-content',
    );
  });

  it('sous 640 px, la ligne de lot a deux niveaux', () => {
    const debut = css.indexOf('@media (max-width: 639px)', css.indexOf('.puce-statut'));
    expect(debut).toBeGreaterThan(-1);
    const bloc = css.slice(debut, css.indexOf('.btn-discret'));
    expect(bloc).toContain('grid-template-areas');
    for (const zone of ['numero', 'restant', 'identite', 'statut']) {
      expect(bloc).toContain(`grid-area: ${zone}`);
    }
  });
});

describe('boutons et messages à icône', () => {
  it('l’icône d’erreur ou d’avertissement garde sa taille sur deux lignes', () => {
    expect(css).toMatch(
      /[.]geste-erreur > svg,\s*[.]geste-avertissement > svg\s*[{]\s*flex-shrink: 0;\s*[}]/,
    );
  });

  it('« Retour à la liste » : un écart par token entre la flèche et le texte', () => {
    expect(css).toMatch(/[.]fiche > [.]btn\s*[{]\s*gap: var[(]--esp-2[)];\s*[}]/);
  });
});

describe('contour de focus des lignes (D-25)', () => {
  it('passe à l’intérieur de la ligne : la liste coupe ce qui dépasse', () => {
    expect(regle('.lot-ligne:focus-visible')).toContain('outline-offset: -2px');
  });
});

describe('bloc Renseignements à 375 px (D-02, D-30)', () => {
  it('la colonne des valeurs peut rétrécir', () => {
    expect(regle('.fiche-qualite')).toContain('grid-template-columns: max-content minmax(0, 1fr)');
  });

  it('un mot très long se coupe et les retours à la ligne restent', () => {
    expect(regle('.fiche-qualite dd')).toContain('overflow-wrap: anywhere');
    expect(regle('.fiche-qualite dd')).toContain('white-space: pre-line');
  });
});
