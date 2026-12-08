// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useUiStore } from '../../store/uiStore';
import { PageReglages } from './PageReglages';

afterEach(() => {
  cleanup();
  useUiStore.getState().aller('stock');
});

describe('PageReglages : export (04.5 C4)', () => {
  it('« Exporter l’Excel » est rendu à côté de « Aide et guide » et mène à l’écran Export', () => {
    render(<PageReglages />);
    const section = screen.getByRole('region', { name: 'Aide et export' });
    const aide = screen.getByRole('button', { name: 'Aide et guide' });
    const exporter = screen.getByRole('button', { name: "Exporter l'Excel" });
    expect(section.contains(aide)).toBe(true);
    expect(section.contains(exporter)).toBe(true);
    expect(exporter.className).toContain('btn');
    fireEvent.click(exporter);
    expect(useUiStore.getState().ecran).toBe('export');
  });
});
