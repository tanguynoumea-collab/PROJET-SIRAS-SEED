// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { capacitesStore } from '../store/capacitesStore';
import { NOMS_CAPACITES } from '../plateforme/types';
import type { EtatCapacite, ModePlateforme, NomCapacite, Plateforme } from '../plateforme/types';
import { Application } from './Application';

const executerSuite = vi.hoisted(() => vi.fn());
vi.mock('../plateforme/contrat/suiteContrat', () => ({ executerSuite }));

function plateforme(mode: ModePlateforme): Plateforme {
  const capacites = Object.fromEntries(
    NOMS_CAPACITES.map((nom) => [nom, { nom, statut: 'disponible' }]),
  ) as Record<NomCapacite, EtatCapacite>;
  return {
    mode,
    capacites,
    sample: null,
    assets: null,
    db: null,
    downloads: null,
    lireAssetTexte: null,
    lireAssetBlob: null,
    limitesSample: null,
  };
}

afterEach(() => {
  cleanup();
  executerSuite.mockReset();
  location.hash = '';
  delete (globalThis as { claude?: unknown }).claude;
});

describe('Application hors claude.ai (PLAT-04)', () => {
  it("mode hors-claude : « Ouvrez l'app dans Claude », ni shell ni diagnostic", () => {
    capacitesStore.setState({ etat: 'pret', plateforme: plateforme('hors-claude') });
    location.hash = '#diagnostic';
    render(<Application />);
    expect(screen.getByText("Ouvrez l'app dans Claude")).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Navigation principale' })).toBeNull();
    expect(screen.queryByText('Lancer la suite de contrat')).toBeNull();
  });
});

describe('Diagnostic', () => {
  it('rien au montage ; le bouton joue la suite une fois et affiche PASS/FAIL', async () => {
    executerSuite.mockResolvedValue([
      { id: 'C1', titre: 'Premier cas', statut: 'PASS' },
      { id: 'C2', titre: 'Second cas', statut: 'FAIL', message: 'raté' },
    ]);
    (globalThis as { claude?: unknown }).claude = {};
    capacitesStore.setState({ etat: 'pret', plateforme: plateforme('reel') });
    const { Diagnostic } = await import('./diagnostic/Diagnostic');
    render(<Diagnostic />);
    expect(executerSuite).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Lancer la suite de contrat' }));
    expect(await screen.findByText('PASS')).toBeTruthy();
    expect(screen.getByText('FAIL')).toBeTruthy();
    expect(executerSuite).toHaveBeenCalledTimes(1);
  });
});
