// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(cleanup);
import { EtiquetteLot } from './EtiquetteLot';

const base = {
  code: 'XXX',
  numeroGroupe: '260101',
  espece: 'Espèce fictive',
  site: 'Site fictif',
  dateReception: '01/01/2026',
  masseTriee: '50 g',
};

describe('EtiquetteLot : tampon', () => {
  it('rend le tampon de sa famille', () => {
    const { container } = render(<EtiquetteLot {...base} tampon="À TRIER" famille="a_trier" />);
    const t = container.querySelector('.tampon.tampon-a_trier');
    expect(t?.textContent).toBe('À TRIER');
  });
  it("le tampon est dans l'en-tête, après le numéro", () => {
    const { container } = render(<EtiquetteLot {...base} tampon="À TRIER" famille="a_trier" />);
    expect(container.querySelector('.etiquette-tete > .etiquette-numero + .tampon')).not.toBeNull();
  });
  it('sans tampon, aucun élément .tampon', () => {
    const { container } = render(<EtiquetteLot {...base} />);
    expect(container.querySelector('.tampon')).toBeNull();
  });
});

describe('EtiquetteLot : tampon qui tombe', () => {
  it('tamponSortant ajoute la classe tampon-sortant', () => {
    const { container } = render(
      <EtiquetteLot {...base} tampon="ÉLIMINÉ" famille="cloture" tamponSortant />,
    );
    expect(container.querySelector('.tampon.tampon-sortant')).not.toBeNull();
    expect(container.querySelector('.tampon-tombe')).toBeNull();
  });

  it('tamponTombe ajoute la classe tampon-tombe', () => {
    const { container } = render(
      <EtiquetteLot {...base} tampon="ÉLIMINÉ" famille="cloture" tamponTombe />,
    );
    expect(container.querySelector('.tampon.tampon-tombe')).not.toBeNull();
  });

  it('sans ces props, le rendu est inchangé', () => {
    const { container } = render(<EtiquetteLot {...base} tampon="ÉPUISÉ" famille="epuise" />);
    expect(container.querySelector('.tampon')?.className).toBe('tampon tampon-epuise');
  });
});
