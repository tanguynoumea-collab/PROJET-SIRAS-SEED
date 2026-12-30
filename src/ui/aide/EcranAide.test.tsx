// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { EcranAide } from './EcranAide';
import { PHRASE_MISE_A_JOUR, SECTIONS_AIDE } from './contenuAide';

const MOTIFS_INTERDITS = [
  'SIRAS_FACTICE_7f3a',
  'creerClaudeFactice',
  'adaptateur factice actif',
  'installerFactice',
];

afterEach(cleanup);

describe('EcranAide', () => {
  it("rend un titre par section, dans l'ordre", () => {
    const { container } = render(<EcranAide />);
    const titres = [...container.querySelectorAll('h3')].map((h) => h.textContent);
    expect(titres).toEqual(SECTIONS_AIDE.map((s) => s.titre));
    expect(SECTIONS_AIDE).toHaveLength(17);
    const apres = titres.indexOf('Retrouver un lot') + 1;
    expect(titres.slice(apres, apres + 2)).toEqual([
      "Voir l'état du stock",
      'Renseigner une espèce',
    ]);
  });

  it('numérote ou met en puces, une ligne par élément', () => {
    const { container } = render(<EcranAide />);
    for (const s of SECTIONS_AIDE) {
      const liste = container
        .querySelector(`#aide-${s.id}`)
        ?.parentElement?.querySelector(s.liste === 'numerotee' ? 'ol' : 'ul');
      expect(liste?.querySelectorAll('li')).toHaveLength(s.lignes.length);
    }
  });

  it('donne la phrase de mise à jour mot pour mot', () => {
    render(<EcranAide />);
    expect(screen.getByText(new RegExp(PHRASE_MISE_A_JOUR))).toBeTruthy();
  });

  it('ne cite plus « Annuler cette sortie », qui n’existe plus', () => {
    const { container } = render(<EcranAide />);
    expect(container.textContent).not.toContain('Annuler cette sortie');
  });

  it('ne contient ni jargon ni motif factice', () => {
    const tout = SECTIONS_AIDE.flatMap((s) => [s.titre, ...s.lignes, s.note ?? '']).join('\n');
    expect(tout).not.toMatch(/\b(artifact|db|seq|asset|npm|zod|xml)\b/i);
    for (const m of MOTIFS_INTERDITS) expect(tout).not.toContain(m);
  });

  it('ne rend aucun bouton sans classe de bouton', () => {
    const { container } = render(<EcranAide />);
    for (const b of container.querySelectorAll('button')) {
      expect(b.className).toMatch(/btn|btn-secondaire|lien-bouton|fiche-ligne/);
    }
  });
});
