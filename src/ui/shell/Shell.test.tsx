// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Shell } from './Shell';

afterEach(cleanup);

describe('Shell', () => {
  it('rend les 5 entrées du rail', () => {
    render(<Shell />);
    const rail = screen.getByRole('navigation', { name: 'Navigation principale' });
    for (const nom of ['Réception', 'Sorties', 'Stock', "Exporter l'Excel", 'Réglages']) {
      expect(within(rail).getByRole('button', { name: nom })).toBeTruthy();
    }
  });

  it('cliquer Réglages met location.hash à #reglages', () => {
    render(<Shell />);
    const rail = screen.getByRole('navigation', { name: 'Navigation principale' });
    fireEvent.click(within(rail).getByRole('button', { name: 'Réglages' }));
    expect(location.hash).toBe('#reglages');
  });
});
