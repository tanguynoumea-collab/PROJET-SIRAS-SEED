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
  it('sans tampon, aucun élément .tampon', () => {
    const { container } = render(<EtiquetteLot {...base} />);
    expect(container.querySelector('.tampon')).toBeNull();
  });
});
