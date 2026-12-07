// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { indexerLots } from '../../domaine/recherche/indexer';
import type { Classeur, Sortie } from '../../domaine/modele/types';
import { baseStore } from '../../store/baseStore';
import type { EtatBase } from '../../store/baseStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { lot } from '../stock/baseDeTest';
import { EcranSorties } from './EcranSorties';

const CLASSES_BOUTON = ['btn', 'btn-secondaire', 'lien-bouton', 'fiche-ligne'];
function attendreClassesBouton(container: HTMLElement): void {
  for (const b of Array.from(container.querySelectorAll('button'))) {
    const ok = CLASSES_BOUTON.some((c) => b.classList.contains(c));
    expect(ok, `bouton sans classe de bouton : « ${b.textContent ?? ''} »`).toBe(true);
  }
}

const MAINTENANT = new Date(2026, 11, 7, 9, 0);
const SORTIE_5: Sortie = {
  ligne: 2,
  numeroLot: '252401',
  dateSortie: 46000,
  poidsFourniG: 5,
  destination: 'Chantier 1',
  remarques: null,
};

function poserBase(): void {
  const classeur = {
    lots: [
      lot(1, { numeroLot: '252401', masseTrieeG: 75 }),
      lot(2, { numeroLot: '252402', masseTrieeG: null }),
      lot(3, { numeroLot: '250101', masseTrieeG: 40 }),
      lot(4, { numeroLot: '250101', masseTrieeG: 40 }),
    ],
    sorties: [SORTIE_5],
    listes: {
      especes: [],
      sites: [],
      clients: [],
      collecteurs: [],
      destinations: ['Chantier 1', 'Pépinière'],
    },
  } as unknown as Classeur;
  baseStore.setState({
    etat: {
      statut: 'pret',
      base: { repli: false, classeur },
      index: indexerLots(classeur),
      anomalies: new Map(),
      bienvenue: false,
    } as unknown as EtatBase,
  });
}

function saisir(id: string, valeur: string): void {
  fireEvent.change(document.getElementById(id) as HTMLInputElement, { target: { value: valeur } });
}

function bouton(nom: string): HTMLButtonElement {
  return screen.getByRole('button', { name: nom }) as HTMLButtonElement;
}

let valider: ReturnType<typeof vi.fn<() => Promise<null>>>;
let preremplir: ReturnType<typeof vi.fn<(ligne: number) => void>>;

beforeEach(() => {
  poserBase();
  valider = vi.fn(() => Promise.resolve(null));
  preremplir = vi.fn();
  sortiesStore.getState().reinitialiser();
  sortiesStore.setState({
    valider,
    preremplirLot: preremplir,
    permission: () => ({ permis: true, raison: null }),
    enregistrementEnCours: null,
    bloqueJusquaRelecture: false,
    messageIncertain: null,
    dernierResultat: null,
  });
  useUiStore.setState({ ecran: 'sorties', ligneLot: null, ficheOuverte: null });
});
afterEach(() => {
  cleanup();
  baseStore.setState({ etat: { statut: 'chargement' } });
});

describe('EcranSorties', () => {
  it('montre les deux cartes et la date du jour par défaut', () => {
    sortiesStore.setState({ formulaire: { ...sortiesStore.getState().formulaire, dateIso: '' } });
    sortiesStore.getState().demarrer({
      plateforme: {} as never,
      horloge: () => MAINTENANT,
    });
    render(<EcranSorties />);
    expect(screen.getByRole('heading', { name: 'Nouvelle sortie' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Dernières sorties' })).toBeTruthy();
    expect((document.getElementById('sortie-date') as HTMLInputElement).value).toBe('2026-12-07');
  });

  it('préremplit le lot à l’arrivée par #sorties/l<ligne>', () => {
    useUiStore.setState({ ligneLot: 1 });
    render(<EcranSorties />);
    expect(preremplir).toHaveBeenCalledTimes(1);
    expect(preremplir).toHaveBeenCalledWith(1);
  });

  it('propose au plus 6 suggestions et pose le numéro au clic', () => {
    const { container } = render(<EcranSorties />);
    saisir('sortie-lot', '2524');
    const suggestions = container.querySelectorAll('.sortie-suggestion');
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(6);
    fireEvent.click(suggestions[0] as HTMLElement);
    expect((document.getElementById('sortie-lot') as HTMLInputElement).value).toMatch(/^2524/);
  });

  it('stock insuffisant : erreur et bouton désactivé', () => {
    render(<EcranSorties />);
    saisir('sortie-lot', '252401');
    saisir('sortie-poids', '80');
    saisir('sortie-destination', 'Chantier 1');
    expect(screen.getByText('Stock insuffisant : il reste 70 g.')).toBeTruthy();
    expect(bouton('Enregistrer la sortie').disabled).toBe(true);
  });

  it('stock inconnu : avertissement, bouton actif', () => {
    const { container } = render(<EcranSorties />);
    saisir('sortie-lot', '252402');
    saisir('sortie-poids', '10');
    saisir('sortie-destination', 'Chantier 1');
    expect(container.querySelector('.sortie-avertissement')?.textContent).toMatch(/^Stock inconnu/);
    expect(bouton('Enregistrer la sortie').disabled).toBe(false);
    fireEvent.click(bouton('Enregistrer la sortie'));
    expect(valider).toHaveBeenCalledTimes(1);
  });

  it('numéro inconnu : « Aucun lot 999999. Vérifier le numéro ? »', () => {
    render(<EcranSorties />);
    saisir('sortie-lot', '999999');
    expect(screen.getByText('Aucun lot 999999. Vérifier le numéro ?')).toBeTruthy();
    expect(bouton('Enregistrer la sortie').disabled).toBe(true);
  });

  it('numéro en double : erreur, bouton désactivé', () => {
    const { container } = render(<EcranSorties />);
    saisir('sortie-lot', '250101');
    saisir('sortie-poids', '10');
    saisir('sortie-destination', 'Chantier 1');
    expect(container.querySelector('.sortie-erreur')).not.toBeNull();
    expect(bouton('Enregistrer la sortie').disabled).toBe(true);
  });

  it('destination hors liste : case de confirmation qui active le bouton', () => {
    render(<EcranSorties />);
    saisir('sortie-lot', '252401');
    saisir('sortie-poids', '10');
    saisir('sortie-destination', 'Marché');
    expect(bouton('Enregistrer la sortie').disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('Écrire « Marché » telle quelle, hors liste'));
    expect(bouton('Enregistrer la sortie').disabled).toBe(false);
  });

  it('succès : message, Voir la fiche du lot et Nouvelle sortie', () => {
    sortiesStore.setState({
      dernierResultat: {
        type: 'succes',
        message: 'Sortie enregistrée : 10 g du lot 252401.',
        numeroLot: '252401',
        ligneSortie: 3,
      },
    });
    const { container } = render(<EcranSorties />);
    expect(screen.getByText('Sortie enregistrée : 10 g du lot 252401.')).toBeTruthy();
    fireEvent.click(bouton('Voir la fiche du lot'));
    expect(useUiStore.getState().ecran).toBe('stock');
    expect(useUiStore.getState().ligneLot).toBe(1);
    attendreClassesBouton(container);
  });

  it('blocage jusqu’à relecture : message, Relire la base, enregistrement désactivé', () => {
    const relire = vi.fn(() => Promise.resolve());
    sortiesStore.setState({
      bloqueJusquaRelecture: true,
      messageIncertain: 'Résultat incertain.',
      relireBase: relire,
    });
    render(<EcranSorties />);
    expect(screen.getByText('Résultat incertain.')).toBeTruthy();
    expect(bouton('Enregistrer la sortie').disabled).toBe(true);
    fireEvent.click(bouton('Relire la base'));
    expect(relire).toHaveBeenCalledTimes(1);
  });

  it('permission refusée : formulaire désactivé avec la raison', () => {
    sortiesStore.setState({
      permission: () => ({ permis: false, raison: 'Espace en lecture seule.' }),
    });
    render(<EcranSorties />);
    expect(screen.getByText('Espace en lecture seule.')).toBeTruthy();
    expect((document.getElementById('sortie-poids') as HTMLInputElement).disabled).toBe(true);
    expect(bouton('Enregistrer la sortie').disabled).toBe(true);
  });

  it('tous les boutons portent une classe de bouton', () => {
    const { container } = render(<EcranSorties />);
    saisir('sortie-destination', 'Marché');
    attendreClassesBouton(container);
  });
});
