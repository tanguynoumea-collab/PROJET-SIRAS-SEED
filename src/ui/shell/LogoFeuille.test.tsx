// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { LogoFeuille } from './LogoFeuille';
import { Rail } from './Rail';

afterEach(cleanup);

describe('LogoFeuille', () => {
  it('est décoratif : aria-hidden, non focalisable, viewBox et classe', () => {
    const { container } = render(<LogoFeuille />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
    expect(svg?.getAttribute('viewBox')).toBeTruthy();
    expect(svg?.classList.contains('marque-logo')).toBe(true);
  });

  it('a un dégradé à 2 arrêts référencé par le tracé de la feuille', () => {
    const { container } = render(<LogoFeuille />);
    const degrade = container.querySelector('linearGradient');
    expect(degrade).not.toBeNull();
    expect(degrade?.querySelectorAll('stop')).toHaveLength(2);
    const id = degrade?.getAttribute('id') ?? '';
    const style = container.querySelector('path')?.getAttribute('style') ?? '';
    expect(style).toContain(`url(#${id})`);
  });

  it('donne des ids de dégradé distincts à deux rendus, chacun référencé par son tracé', () => {
    const { container } = render(
      <div>
        <LogoFeuille />
        <LogoFeuille />
      </div>,
    );
    const svgs = container.querySelectorAll('svg');
    expect(svgs).toHaveLength(2);
    const ids = Array.from(svgs).map((s) => s.querySelector('linearGradient')?.getAttribute('id'));
    expect(ids[0]).not.toBe(ids[1]);
    svgs.forEach((s, i) => {
      const style = s.querySelector('path')?.getAttribute('style') ?? '';
      expect(style).toContain(`url(#${ids[i]})`);
    });
  });

  it("n'utilise que des caractères sûrs dans l'id du dégradé", () => {
    const { container } = render(<LogoFeuille />);
    const id = container.querySelector('linearGradient')?.getAttribute('id') ?? '';
    expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe('Rail', () => {
  it('affiche le logo SVG décoratif et le nom SIRAS, sans ancienne forme CSS', () => {
    const { container } = render(<Rail />);
    const rail = screen.getByRole('navigation', { name: 'Navigation principale' });
    const logo = rail.querySelector('svg.marque-logo');
    expect(logo).not.toBeNull();
    expect(logo?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('.marque-feuille')).toBeNull();
    expect(within(rail).getByText('SIRAS')).toBeTruthy();
  });
});
