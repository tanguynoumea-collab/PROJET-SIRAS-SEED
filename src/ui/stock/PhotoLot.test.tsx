// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { PhotoLot } from './PhotoLot';

const poserDb = (get: () => Promise<unknown>): void =>
  baseStore.setState({ db: { doc: () => ({ get }) } as never });

afterEach(() => {
  cleanup();
  baseStore.setState({ db: null });
});

describe('PhotoLot', () => {
  it('document absent : pas de photo pour ce lot', async () => {
    poserDb(async () => ({ exists: false }));
    render(<PhotoLot cle="X" />);
    expect(await screen.findByText(/Pas de photo pour ce lot/)).toBeTruthy();
  });

  it('panne puis Réessayer : la photo apparaît', async () => {
    const get = vi
      .fn()
      .mockRejectedValueOnce(new Error('panne'))
      .mockResolvedValue({ exists: true, data: () => ({ assetId: 'a1' }) });
    poserDb(get);
    render(<PhotoLot cle="X" />);
    expect(await screen.findByText(/Photo indisponible pour le moment\./)).toBeTruthy();
    expect(screen.queryByText(/Pas de photo/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByAltText("Fiche d'origine du lot X")).toBeTruthy();
  });

  it('lecture en attente : « Recherche de la photo… », ni image ni « Pas de photo »', () => {
    poserDb(() => new Promise<never>(() => undefined));
    const { container } = render(<PhotoLot cle="X" />);
    expect(screen.getByText('Recherche de la photo…')).toBeTruthy();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.queryByText(/Pas de photo/)).toBeNull();
  });

  it('sans base : « Photo indisponible », sans « Réessayer »', () => {
    baseStore.setState({ db: null });
    render(<PhotoLot cle="X" />);
    expect(
      screen.getByText("Photo indisponible : la base de l'app n'est pas accessible."),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
  });

  it("erreur de chargement de l'image : indisponible, pas absente", async () => {
    poserDb(async () => ({ exists: true, data: () => ({ assetId: 'a1' }) }));
    render(<PhotoLot cle="X" />);
    fireEvent.error(await screen.findByAltText("Fiche d'origine du lot X"));
    expect(await screen.findByText(/Photo indisponible pour le moment\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy();
    expect(screen.queryByText(/Pas de photo/)).toBeNull();
  });
});
