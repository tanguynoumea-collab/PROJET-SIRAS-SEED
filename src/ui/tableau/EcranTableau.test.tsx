// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Synthese } from '../../domaine/stock/syntheseTypes';
import type { Plateforme } from '../../plateforme/types';
import { baseStore } from '../../store/baseStore';
import { especeStore } from '../../store/especeStore';
import { gesteStore } from '../../store/gesteStore';
import { MESSAGE_ATTENDRE_ECRITURE, MESSAGE_REFUS_EN_ATTENTE } from '../../store/messages';
import { useUiStore } from '../../store/uiStore';
import { attributsV2, classeurV2, listesV2, lotV2 } from '../../../tests/fabriques/classeurV2';
import { etatPretV2 } from '../../../tests/fabriques/baseDeTestV2';
import { EcranTableau } from './EcranTableau';

// Permet de fabriquer une carte en échec ; null : la vraie synthèse.
const truquage = vi.hoisted(() => ({
  retouche: null as null | ((s: Synthese) => Synthese),
}));
vi.mock('../../store/synthese', async (original) => {
  const reel = await original<typeof import('../../store/synthese')>();
  return {
    ...reel,
    useSynthese: () => {
      const s = reel.useSynthese();
      return s && truquage.retouche ? truquage.retouche(s) : s;
    },
  };
});

const ECHEC = "Cette carte n'a pas pu être calculée. Les autres restent justes.";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  truquage.retouche = null;
  especeStore.setState(especeStore.getInitialState(), true);
  gesteStore.setState(gesteStore.getInitialState(), true);
  baseStore.setState({ etat: { statut: 'chargement' }, ecritureEnCours: null });
  useUiStore.getState().aller('reception');
});

const listes = listesV2({
  especes: [
    { code: 'EXA', espece: 'Exemplum montanum' },
    { code: 'FIC', espece: 'Exemplum fictum' },
  ],
});

const lots = [
  lotV2(2),
  lotV2(3),
  lotV2(4, { masseTrieeG: null }),
  lotV2(5, { espece: 'Exemplum fictum' }),
];

function ouvrirAvecSeuil() {
  const attributs = [
    attributsV2(2, 'Exemplum montanum', {
      seuilMinimal: { etat: 'renseigne', valeur: 5000 },
    }),
    attributsV2(3, 'Exemplum fictum'),
  ];
  baseStore.setState({ etat: etatPretV2(classeurV2(lots, [], [], listes, attributs)) });
  render(<EcranTableau />);
}

const titres = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
const CARTES = ['Stock par espèce', 'Sous le seuil', 'Ce qui vieillit', 'À compléter'];

describe('EcranTableau : états de la base', () => {
  it('chargement : aria-busy et quatre blocs de squelette', () => {
    const { container } = render(<EcranTableau />);
    const squelette = container.querySelector('[aria-busy="true"]');
    expect(squelette?.children).toHaveLength(4);
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('erreur injoignable : message et « Réessayer »', () => {
    const reessayer = vi.fn(async () => undefined);
    baseStore.setState({
      etat: { statut: 'erreur', code: 'injoignable', message: 'Base injoignable.' },
      reessayer,
    });
    render(<EcranTableau />);
    const alerte = screen.getByRole('alert', { name: 'Tableau de bord' });
    expect(alerte.textContent).toContain('Base injoignable.');
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(reessayer).toHaveBeenCalled();
  });

  it('format ancien : le message seul', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'format_ancien', message: 'Base à l’ancien format.' },
    });
    render(<EcranTableau />);
    expect(screen.getByRole('alert').textContent).toBe('Base à l’ancien format.');
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('EcranTableau : premier jour (aucun attribut, lots présents)', () => {
  beforeEach(() => {
    baseStore.setState({ etat: etatPretV2(classeurV2(lots, [], [], listes)) });
  });

  it('dit pourquoi aucune alerte n’est possible et nomme l’espèce la plus fournie', () => {
    render(<EcranTableau />);
    const bandeau = screen.getByRole('region', { name: 'Alertes' });
    expect(bandeau.textContent).toContain("Pas encore d'alerte possible");
    expect(bandeau.textContent).toContain('Exemplum montanum');
  });

  it('montre les quatre cartes, dans l’ordre du plan de design', () => {
    render(<EcranTableau />);
    expect(titres()).toEqual(CARTES);
    expect(
      screen.getByRole('button', { name: /Voir les 3 lots de Exemplum montanum/ }),
    ).toBeTruthy();
    expect(screen.getByText("Aucune espèce n'a encore de seuil minimal")).toBeTruthy();
    expect(screen.getByText('Âge des lots encore en stock, par année de réception')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^2025 : 4 lots$/ })).toBeTruthy();
  });

  const renseigner = () => screen.getByRole('button', { name: 'Renseigner Exemplum montanum' });
  const capacite = (nom: string, statut: string) => ({ nom, statut });
  const demarrer = (assets: string) =>
    especeStore.getState().demarrer({
      plateforme: {
        capacites: {
          sample: capacite('sample', 'disponible'),
          assets: capacite('assets', assets),
          db: capacite('db', 'disponible'),
          downloads: capacite('downloads', 'disponible'),
        },
        limitesSample: null,
      } as unknown as Plateforme,
    });

  it('« Renseigner » ouvre la fiche, modification ouverte sur cette espèce', () => {
    const attributs = [attributsV2(7, 'Exemplum montanum')];
    baseStore.setState({ etat: etatPretV2(classeurV2(lots, [], [], listes, attributs)) });
    demarrer('disponible');
    render(<EcranTableau />);
    fireEvent.click(renseigner());
    expect(location.hash).toBe('#espece/l7');
    expect(especeStore.getState().edition?.ligne).toBe(7);
  });

  it('en lecture seule : la fiche s’ouvre, sans modification', () => {
    const attributs = [attributsV2(7, 'Exemplum montanum')];
    baseStore.setState({ etat: etatPretV2(classeurV2(lots, [], [], listes, attributs)) });
    demarrer('absente');
    render(<EcranTableau />);
    fireEvent.click(renseigner());
    expect(location.hash).toBe('#espece/l7');
    expect(especeStore.getState().edition).toBeNull();
  });

  const refuserGeste = () => {
    gesteStore.getState().ouvrir('test', 2);
    gesteStore.setState({ dernierResultat: { type: 'refus', message: 'Refus.', ligne: 2 } });
  };
  it.each([
    [
      'une écriture',
      MESSAGE_ATTENDRE_ECRITURE,
      () => baseStore.setState({ ecritureEnCours: 'geste' }),
    ],
    ['un refus', MESSAGE_REFUS_EN_ATTENTE, refuserGeste],
  ])(
    '%s attend : « Renseigner » désactivé, raison reliée, les fiches se lisent',
    (_, raison, poser) => {
      demarrer('disponible');
      useUiStore.getState().aller('tableau');
      render(<EcranTableau />);
      act(() => {
        poser();
      });
      const bouton = renseigner() as HTMLButtonElement;
      expect(bouton.disabled).toBe(true);
      const id = bouton.getAttribute('aria-describedby') ?? '';
      expect(document.getElementById(id)?.textContent).toBe(raison);
      fireEvent.click(bouton);
      expect(location.hash).toBe('#tableau');
      expect(especeStore.getState().edition).toBeNull();
      const autres = screen.getAllByRole<HTMLButtonElement>('button').filter((b) => b !== bouton);
      expect(autres.filter((b) => b.disabled)).toEqual([]);
      fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la fiche de Exemplum fictum' }));
      expect(location.hash).toMatch(/^#espece[/]l/);
    },
  );

  it('aucun « 0 g »', () => {
    const { container } = render(<EcranTableau />);
    expect(container.textContent).not.toMatch(/(?<![0-9])0\s?g(?![a-z])/);
  });

  it('base sans lot : « Aucun lot en stock », et rien à renseigner', () => {
    baseStore.setState({ etat: etatPretV2(classeurV2([], [], [], listes)) });
    render(<EcranTableau />);
    expect(screen.getAllByText('Aucun lot en stock').length).toBeGreaterThan(0);
    expect(titres()).toEqual(CARTES);
    expect(screen.queryByRole('button', { name: /Renseigner/ })).toBeNull();
  });
});

describe('EcranTableau : une carte en échec', () => {
  it("calcul en échec : « Cette carte n'a pas pu être calculée », les trois autres restent", () => {
    truquage.retouche = (s) => ({ ...s, sousSeuil: { ok: false } });
    ouvrirAvecSeuil();
    expect(screen.getByText(ECHEC)).toBeTruthy();
    expect(titres()).toEqual(CARTES);
    expect(screen.getByRole('heading', { name: 'Sous le seuil' }).id).toBe('carte-seuil');
  });

  it('carte qui lève au rendu : même message, les autres présentes', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    truquage.retouche = (s) => ({ ...s, aCompleter: { ok: true, valeur: null as never } });
    ouvrirAvecSeuil();
    expect(screen.getByText(ECHEC)).toBeTruthy();
    expect(titres()).toEqual(CARTES);
    expect(screen.queryByRole('button', { name: 'Recharger' })).toBeNull();
  });
});

describe('EcranTableau : bandeau', () => {
  it('un clic sur un nombre donne le focus au titre de la carte, sans changer l’adresse', () => {
    ouvrirAvecSeuil();
    const avant = location.hash;
    fireEvent.click(screen.getByRole('button', { name: /sous son seuil/ }));
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Sous le seuil' }));
    expect(location.hash).toBe(avant);
  });
});

describe('EcranTableau : reprise après relecture (D-23)', () => {
  // Une nouvelle base de même contenu : la synthèse est recalculée.
  const relire = () =>
    act(() => baseStore.setState({ etat: etatPretV2(classeurV2(lots, [], [], listes)) }));

  it('une carte en échec s’affiche de nouveau sans quitter l’écran', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    truquage.retouche = (s) => ({ ...s, aCompleter: { ok: true, valeur: null as never } });
    ouvrirAvecSeuil();
    expect(screen.getByText(ECHEC)).toBeTruthy();
    truquage.retouche = null;
    relire();
    expect(screen.queryByText(ECHEC)).toBeNull();
    expect(titres()).toEqual(CARTES);
  });

  it('la recherche tapée survit à une relecture', () => {
    ouvrirAvecSeuil();
    const champ = () => screen.getByLabelText<HTMLInputElement>(/Trouver une espèce/);
    fireEvent.change(champ(), { target: { value: 'fictum' } });
    relire();
    expect(champ().value).toBe('fictum');
  });
});
