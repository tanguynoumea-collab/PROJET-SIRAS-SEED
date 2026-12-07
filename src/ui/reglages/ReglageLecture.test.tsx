// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { receptionStore } from '../../store/receptionStore';
import type { ReceptionEtat } from '../../store/receptionStore';
import { ReglageLecture } from './ReglageLecture';

const OUI = { permis: true, raison: null };
let changerNiveau: ReturnType<typeof vi.fn>;

function poser(etat: Partial<ReceptionEtat>): void {
  receptionStore.setState({
    niveau: 'default',
    reglageNonSauvegarde: false,
    disponibilites: {
      ajoutPhoto: OUI,
      lecture: OUI,
      enregistrement: OUI,
      saisieManuelle: OUI,
      niveauComplexe: OUI,
    },
    changerNiveau,
    ...etat,
  } as Partial<ReceptionEtat>);
}

beforeEach(() => {
  changerNiveau = vi.fn(async () => undefined);
});
afterEach(cleanup);

const approfondie = () => screen.getByLabelText(/Approfondie/) as HTMLInputElement;

describe('ReglageLecture (D-04)', () => {
  it('Standard par défaut, deux choix dans un groupe nommé', () => {
    poser({});
    render(<ReglageLecture />);
    expect(screen.getByRole('group', { name: 'Lecture des fiches' })).toBeTruthy();
    expect((screen.getByLabelText('Standard') as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText(/plus lente, consomme plus de votre quota/)).toBeTruthy();
  });

  it('choisir Approfondie appelle changerNiveau', () => {
    poser({});
    render(<ReglageLecture />);
    fireEvent.click(approfondie());
    expect(changerNiveau).toHaveBeenCalledWith('complex');
  });

  it('la valeur affichée est celle du store', () => {
    poser({ niveau: 'complex' });
    render(<ReglageLecture />);
    expect(approfondie().checked).toBe(true);
  });

  it('niveau complexe non permis : désactivé avec sa raison', () => {
    poser({
      disponibilites: {
        ajoutPhoto: OUI,
        lecture: OUI,
        enregistrement: OUI,
        saisieManuelle: OUI,
        niveauComplexe: { permis: false, raison: 'Ce niveau de lecture est indisponible.' },
      },
    });
    render(<ReglageLecture />);
    expect(approfondie().disabled).toBe(true);
    expect(screen.getByText('Ce niveau de lecture est indisponible.')).toBeTruthy();
  });

  it('échec d’écriture : message de visite seulement', () => {
    poser({ reglageNonSauvegarde: true });
    render(<ReglageLecture />);
    expect(
      screen.getByText('Réglage non sauvegardé : il vaut pour cette visite seulement.'),
    ).toBeTruthy();
  });
});
