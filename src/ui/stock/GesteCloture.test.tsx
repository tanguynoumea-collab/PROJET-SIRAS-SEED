// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { gesteStore } from '../../store/gesteStore';
import { classeurV2, etatPretV2, lotV2, mouvementV2 } from '../../../tests/fabriques/baseDeTestV2';
import { PanneauGeste } from './PanneauGeste';

const initial = gesteStore.getState();

// Ligne 2 Disponible (restant 342 g), 3 Disponible (destination), 4 À trier, 5 Épuisé.
function base() {
  const l2 = lotV2(2, { masseTrieeG: 500 });
  const l3 = lotV2(3, { masseTrieeG: 500 });
  const l4 = lotV2(4, { masseBruteG: 800, masseTrieeG: null });
  const l5 = lotV2(5, { masseTrieeG: 100 });
  const mouvements = [
    mouvementV2(2, { identifiant: l2.identifiant, masseG: 158 }),
    mouvementV2(3, { identifiant: l5.identifiant, masseG: 100 }),
  ];
  return etatPretV2(classeurV2([l2, l3, l4, l5], mouvements));
}

function ouvrir(ligne: number) {
  gesteStore.getState().ouvrir('cloture', ligne);
  return render(<PanneauGeste ligne={ligne} onFerme={() => undefined} />);
}

const choisir = (valeur: string): void => {
  fireEvent.change(screen.getByLabelText('Clôture'), { target: { value: valeur } });
};

beforeEach(() => {
  baseStore.setState({ etat: base(), db: {} as never });
  gesteStore.setState({ permission: () => ({ permis: true, raison: null }) } as never);
});

afterEach(() => {
  cleanup();
  gesteStore.setState(initial, true);
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, db: null, baseARelire: false });
});

describe('GesteCloture', () => {
  it('lot Disponible : propose les trois clôtures, jamais « Épuisé (historique) »', () => {
    ouvrir(2);
    const options = [...screen.getByLabelText('Clôture').querySelectorAll('option')].map(
      (o) => o.textContent,
    );
    expect(options).toEqual(['Choisir une clôture', 'Éliminé', 'Fusionné', 'Introuvable']);
    expect(screen.getByLabelText('Date de clôture')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Clôturer le lot' })).toBeTruthy();
  });

  it('Éliminé fait apparaître le motif, Fusionné le lot de destination', () => {
    ouvrir(2);
    expect(screen.queryByLabelText('Motif')).toBeNull();
    choisir('Éliminé');
    expect(screen.getByLabelText('Motif')).toBeTruthy();
    choisir('Fusionné');
    expect(screen.queryByLabelText('Motif')).toBeNull();
    expect(screen.getByLabelText('Fusionné dans').getAttribute('id')).toBe('geste-destination');
  });

  it('lot non Disponible : pas de fusion, et la ligne dit pourquoi', () => {
    for (const ligne of [4, 5]) {
      cleanup();
      gesteStore.setState(initial, true);
      gesteStore.setState({ permission: () => ({ permis: true, raison: null }) } as never);
      ouvrir(ligne);
      const options = [...screen.getByLabelText('Clôture').querySelectorAll('option')].map(
        (o) => o.textContent,
      );
      expect(options).not.toContain('Fusionné');
      expect(screen.getByText("La fusion n'est proposée que pour un lot Disponible.")).toBeTruthy();
    }
  });

  it('récapitulatif de l’élimination avant le bouton', () => {
    ouvrir(2);
    choisir('Éliminé');
    fireEvent.change(screen.getByLabelText('Motif'), {
      target: { value: screen.getByLabelText('Motif').querySelectorAll('option')[1]?.value },
    });
    expect(screen.getByText('342 g restants partiront avec la clôture')).toBeTruthy();
  });

  it('récapitulatif de la fusion et bouton « Clôturer et fusionner »', () => {
    ouvrir(2);
    expect(screen.getByRole('button', { name: 'Clôturer le lot' })).toBeTruthy();
    choisir('Fusionné');
    fireEvent.change(screen.getByLabelText('Fusionné dans'), { target: { value: 'EXA-250003' } });
    expect(screen.getByText('342 g seront ajoutés au lot EXA-250003')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Clôturer et fusionner' })).toBeTruthy();
  });

  it('destination inconnue : « Aucun lot … » lié au champ', () => {
    ouvrir(2);
    choisir('Fusionné');
    const champ = screen.getByLabelText('Fusionné dans');
    fireEvent.change(champ, { target: { value: 'ABC-26 15 04' } });
    const message = screen.getByText('Aucun lot ABC-26 15 04');
    expect(champ.getAttribute('aria-invalid')).toBe('true');
    expect(champ.getAttribute('aria-describedby')).toContain(
      message.closest('p')?.getAttribute('id'),
    );
  });

  it('la liste des motifs commence par « Choisir un motif »', () => {
    ouvrir(2);
    choisir('Éliminé');
    expect(screen.getByLabelText('Motif').querySelector('option')?.textContent).toBe(
      'Choisir un motif',
    );
  });

  it('clôture non choisie : l’erreur apparaît après la tentative', () => {
    ouvrir(2);
    expect(screen.queryByText('Choisissez la clôture.')).toBeNull();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Clôturer le lot' }));
    });
    expect(screen.getByText('Choisissez la clôture.')).toBeTruthy();
  });
});

describe('GesteCloture : lot de destination à la touche Entrée', () => {
  const taper = (value: string): HTMLInputElement => {
    ouvrir(2);
    choisir('Fusionné');
    const champ = screen.getByLabelText('Fusionné dans') as HTMLInputElement;
    champ.focus();
    fireEvent.change(champ, { target: { value } });
    return champ;
  };
  const propositions = (): HTMLButtonElement[] => [
    ...document.querySelectorAll<HTMLButtonElement>('.sortie-suggestion'),
  ];
  let valider: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    valider = vi.fn().mockResolvedValue(null);
    gesteStore.setState({ valider } as never);
  });

  it('une seule proposition : Entrée la choisit sans rien envoyer', () => {
    const champ = taper('250003');
    expect(propositions()).toHaveLength(1);
    expect(fireEvent.keyDown(champ, { key: 'Enter' })).toBe(false);
    expect(champ.value).toBe('EXA-250003');
    expect(document.activeElement).toBe(champ);
    expect(valider).not.toHaveBeenCalled();
  });

  it('plusieurs propositions : Entrée va à la première, le clic choisit et revient au champ', () => {
    const champ = taper('EXA');
    const [premiere] = propositions();
    expect(propositions().length).toBeGreaterThan(1);
    expect(fireEvent.keyDown(champ, { key: 'Enter' })).toBe(false);
    expect(document.activeElement).toBe(premiere);
    expect(champ.value).toBe('EXA');
    expect(valider).not.toHaveBeenCalled();
    const identifiant = premiere?.querySelector('.donnees')?.textContent;
    fireEvent.click(premiere as HTMLElement);
    expect(champ.value).toBe(identifiant);
    expect(document.activeElement).toBe(champ);
  });

  it('identifiant exact, sans proposition : Entrée enverra le formulaire', () => {
    const champ = taper('EXA-250003');
    expect(propositions()).toHaveLength(0);
    expect(fireEvent.keyDown(champ, { key: 'Enter' })).toBe(true);
  });
});
