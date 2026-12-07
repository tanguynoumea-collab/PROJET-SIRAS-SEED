// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { capacitesStore } from '../../store/capacitesStore';
import { NOMS_CAPACITES } from '../../plateforme/types';
import type { EtatCapacite, ModePlateforme, NomCapacite, Plateforme } from '../../plateforme/types';
import { EtatApp } from './EtatApp';

function plateforme(
  surcharges: Partial<Record<NomCapacite, Omit<EtatCapacite, 'nom'>>> = {},
  mode: ModePlateforme = 'reel',
): Plateforme {
  const capacites = Object.fromEntries(
    NOMS_CAPACITES.map((nom) => [nom, { nom, statut: 'disponible', ...surcharges[nom] }]),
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

function afficher(p: Plateforme) {
  capacitesStore.setState({ etat: 'pret', plateforme: p });
  render(<EtatApp />);
}

afterEach(cleanup);

describe('EtatApp (PLAT-01)', () => {
  it('4 capacités disponibles : 4 lignes « Disponible » et « Mode : claude.ai »', () => {
    afficher(plateforme());
    expect(screen.getAllByText('Disponible')).toHaveLength(4);
    expect(screen.getByText('Mode : claude.ai')).toBeTruthy();
  });

  it('sample absente : statut et message de repli', () => {
    afficher(plateforme({ sample: { statut: 'absente' } }));
    expect(screen.getByText('Absente')).toBeTruthy();
    expect(
      screen.getByText(
        'Claude ne peut pas lire les photos dans cette vue. La saisie à la main restera possible.',
      ),
    ).toBeTruthy();
  });

  it('assets refusée : statut et message', () => {
    afficher(plateforme({ assets: { statut: 'refusee' } }));
    expect(screen.getByText('Refusée')).toBeTruthy();
    expect(
      screen.getByText(
        "Le classeur ne peut pas être enregistré dans l'app : aucune saisie ne sera enregistrée.",
      ),
    ).toBeTruthy();
  });

  it('db indisponible : statut et détail technique entre parenthèses', () => {
    afficher(plateforme({ db: { statut: 'indisponible', detail: 'délai dépassé' } }));
    expect(screen.getByText("Indisponible pour l'instant")).toBeTruthy();
    expect(screen.getByText('(délai dépassé)')).toBeTruthy();
  });

  it('mode factice : bandeau de développement', () => {
    afficher(plateforme({}, 'factice'));
    expect(
      screen.getByText('Mode développement : adaptateur factice (aucune donnée réelle)'),
    ).toBeTruthy();
  });
});
