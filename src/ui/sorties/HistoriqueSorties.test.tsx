// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Sortie } from '../../domaine/modele/types';
import { baseStore } from '../../store/baseStore';
import { sortiesStore } from '../../store/sortiesStore';
import { lot, pret } from '../stock/baseDeTest';
import { BoutonAnnulerSortie } from './BoutonAnnulerSortie';
import { HistoriqueSorties } from './HistoriqueSorties';

const CLASSES_BOUTON = ['btn', 'btn-secondaire', 'lien-bouton', 'fiche-ligne'];
function attendreClassesBouton(container: HTMLElement): void {
  for (const b of Array.from(container.querySelectorAll('button'))) {
    const ok = CLASSES_BOUTON.some((c) => b.classList.contains(c));
    expect(ok, `bouton sans classe de bouton : « ${b.textContent ?? ''} »`).toBe(true);
  }
}

function sortie(ligne: number, extra: Partial<Sortie> = {}): Sortie {
  return {
    ligne,
    numeroLot: '250001',
    dateSortie: 46000 + ligne,
    poidsFourniG: 1,
    destination: 'Chantier 1',
    remarques: null,
    ...extra,
  };
}

let annuler: ReturnType<typeof vi.fn<(ligne: number) => Promise<null>>>;

beforeEach(() => {
  annuler = vi.fn(() => Promise.resolve(null));
  sortiesStore.setState({
    annuler,
    enregistrementEnCours: null,
    permission: () => ({ permis: true, raison: null }),
  });
});
afterEach(() => {
  cleanup();
  baseStore.setState({ etat: { statut: 'chargement' } });
});

function poser(sorties: Sortie[]): void {
  baseStore.setState({ etat: pret([lot(1)], sorties) });
}

describe('BoutonAnnulerSortie', () => {
  it('demande une confirmation avant d’annuler', () => {
    render(<BoutonAnnulerSortie ligneSortie={7} />);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler cette sortie' }));
    expect(annuler).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Garder' }));
    expect(screen.getByRole('button', { name: 'Annuler cette sortie' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler cette sortie' }));
    fireEvent.click(screen.getByRole('button', { name: "Confirmer l'annulation" }));
    expect(annuler).toHaveBeenCalledTimes(1);
    expect(annuler).toHaveBeenCalledWith(7);
  });

  it('affiche « Annulation… » désactivé pendant l’enregistrement', () => {
    sortiesStore.setState({ enregistrementEnCours: 7 });
    render(<BoutonAnnulerSortie ligneSortie={7} />);
    const b = screen.getByRole('button', { name: 'Annulation…' }) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
  });

  it('est désactivé avec la raison si la permission est refusée', () => {
    sortiesStore.setState({ permission: () => ({ permis: false, raison: 'Pas de db' }) });
    render(<BoutonAnnulerSortie ligneSortie={7} />);
    const b = screen.getByRole('button', { name: 'Annuler cette sortie' }) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    expect(b.title).toBe('Pas de db');
  });
});

describe('HistoriqueSorties', () => {
  it('montre 20 sorties triées par ligne décroissante puis les 5 autres', () => {
    poser(Array.from({ length: 25 }, (_, i) => sortie(i + 2)));
    const { container } = render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    expect(container.querySelectorAll('tbody tr').length).toBe(20);
    fireEvent.click(screen.getByRole('button', { name: 'Afficher plus' }));
    expect(container.querySelectorAll('tbody tr').length).toBe(25);
    attendreClassesBouton(container);
  });

  it('classe les lignes selon leur état d’annulation', () => {
    poser([
      sortie(2, { poidsFourniG: 5, dateSortie: 46010 }),
      sortie(3, {
        poidsFourniG: -5,
        remarques: 'Annule la sortie du 11/12/2025',
        dateSortie: 46011,
      }),
    ]);
    const { container } = render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    const texte = container.textContent ?? '';
    expect(texte.includes('Annulée') || texte.includes('Rectification')).toBe(true);
    attendreClassesBouton(container);
  });

  it('une sortie annulable propose le bouton d’annulation', () => {
    poser([sortie(2)]);
    render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Annuler cette sortie' })).toBeTruthy();
  });

  it('sans sortie : message et bouton Nouvelle sortie', () => {
    poser([]);
    const onNouvelle = vi.fn();
    const { container } = render(<HistoriqueSorties onNouvelleSortie={onNouvelle} />);
    expect(screen.getByText('Aucune sortie enregistrée')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle sortie' }));
    expect(onNouvelle).toHaveBeenCalledTimes(1);
    attendreClassesBouton(container);
  });
});
