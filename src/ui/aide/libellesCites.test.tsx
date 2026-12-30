// @vitest-environment jsdom
// L'Aide ne cite que des libellés qui existent : chaque texte entre « et » est retrouvé sur les
// écrans rendus par le Shell (D-24). Un bouton renommé ou disparu fait échouer ce test.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { baseStore } from '../../store/baseStore';
import { especeStore } from '../../store/especeStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import {
  attributsV2,
  classeurV2,
  listesV2,
  lotV2,
  mouvementV2,
} from '../../../tests/fabriques/classeurV2';
import { etatPretV2 } from '../../../tests/fabriques/baseDeTestV2';
import { Shell } from '../shell/Shell';
import { SECTIONS_AIDE } from './contenuAide';

const permisEspece = especeStore.getState().permission;
const permisSorties = sortiesStore.getState().permission;
const toutPermis = () => ({ permis: true, raison: null });

/** La remarque écrite par l'app dans le classeur : ce n'est pas un libellé de l'interface. */
const HORS_INTERFACE = 'Annule le mouvement du JJ/MM/AAAA';

/** Textes des boutons, liens, titres et étiquettes, et noms donnés par `aria-label`. */
function releverLibelles(dans: Set<string>): void {
  for (const e of document.querySelectorAll('button, a, h2, h3, h4, label, [aria-label]')) {
    for (const texte of [e.textContent, e.getAttribute('aria-label')]) {
      if (texte) dans.add(texte.trim());
    }
  }
}

function cites(idSection: string): string[] {
  const section = SECTIONS_AIDE.find((s) => s.id === idSection);
  if (!section) return [];
  const texte = [...section.lignes, section.note ?? ''].join('\n');
  return [...texte.matchAll(/«\s*([^»]*?)\s*»/g)]
    .map((m) => m[1] as string)
    .filter((c) => c !== HORS_INTERFACE);
}

function absents(idSection: string, libelles: Set<string>): string[] {
  const attendus = cites(idSection);
  // Une section sans aucune citation passerait sans rien vérifier.
  expect(attendus.length).toBeGreaterThan(0);
  return attendus.filter((c) => !libelles.has(c));
}

/** Deux espèces en stock : la première a un seuil, la seconde aucune information. */
function poserBase(): void {
  const listes = listesV2({
    especes: [
      { code: 'EXA', espece: 'Exemplum montanum' },
      { code: 'FIC', espece: 'Exemplum fictum' },
    ],
  });
  const classeur = classeurV2(
    [lotV2(2, { espece: 'Exemplum montanum' }), lotV2(3, { espece: 'Exemplum fictum' })],
    [mouvementV2(2, { identifiant: 'EXA-250002', masseG: 1 })],
    [],
    listes,
    [
      attributsV2(2, 'Exemplum montanum', {
        code: 'EXA',
        seuilMinimal: { etat: 'renseigne', valeur: 500 },
      }),
      attributsV2(3, 'Exemplum fictum', { code: 'FIC' }),
    ],
  );
  baseStore.setState({ etat: etatPretV2(classeur) });
}

afterEach(() => {
  cleanup();
  especeStore.setState(especeStore.getInitialState(), true);
  especeStore.setState({ permission: permisEspece });
  sortiesStore.setState({ permission: permisSorties });
  baseStore.setState({ etat: { statut: 'chargement' } });
  useUiStore.getState().aller('reception');
  location.hash = '';
});

describe('libellés cités par l’Aide', () => {
  it('« Voir l’état du stock » : tout est sur le tableau de bord', () => {
    poserBase();
    useUiStore.getState().aller('tableau');
    render(<Shell />);
    const libelles = new Set<string>();
    releverLibelles(libelles);
    expect(absents('etat-stock', libelles)).toEqual([]);
  });

  it('« Renseigner une espèce » : tableau de bord, fiche en modification, puis après un succès', () => {
    poserBase();
    especeStore.setState({ permission: toutPermis });
    useUiStore.getState().aller('tableau');
    render(<Shell />);
    const libelles = new Set<string>();
    releverLibelles(libelles);

    act(() => {
      especeStore.getState().ouvrir(2);
      useUiStore.getState().ouvrirEspece(2);
    });
    expect(screen.getByRole('form', { name: 'Modifier les attributs' })).toBeTruthy();
    releverLibelles(libelles);

    act(() => {
      especeStore.getState().fermer();
      especeStore.setState({
        dernierResultat: { type: 'succes', message: 'Fiche enregistrée', ligne: 2 },
      });
    });
    releverLibelles(libelles);

    expect(absents('renseigner-espece', libelles)).toEqual([]);
  });

  it('« Corriger une sortie » : Sorties, avant puis pendant la confirmation', () => {
    poserBase();
    sortiesStore.setState({ permission: toutPermis });
    useUiStore.getState().aller('sorties');
    render(<Shell />);
    const libelles = new Set<string>();
    releverLibelles(libelles);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    releverLibelles(libelles);
    expect(absents('annulation', libelles)).toEqual([]);
  });
});
