// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { gesteStore } from '../../store/gesteStore';
import type { TypeGesteOuvert } from '../../store/gesteStore';
import { ChampLot } from '../sorties/ChampLot';
import { classeurV2, etatPretV2, lotV2, mouvementV2 } from '../../../tests/fabriques/baseDeTestV2';
import { PanneauGeste } from './PanneauGeste';

// Seule l'écriture elle-même est remplacée : elle reste en attente, pour compter les demandes.
const ecriture = vi.hoisted(() => vi.fn(() => new Promise<never>(() => undefined)));
vi.mock('../../base/enregistrerGeste', async (original) => ({
  ...(await original<typeof import('../../base/enregistrerGeste')>()),
  enregistrerGeste: ecriture,
}));

const initial = gesteStore.getState();
const assurerBaseAJour = baseStore.getState().assurerBaseAJour;

// Ligne 2 À trier (brut 800), ligne 3 Disponible, ligne 4 Éliminé.
function base(options: { repli?: boolean } = {}) {
  const l2 = lotV2(2, { masseBruteG: 800, masseTrieeG: null });
  const l3 = lotV2(3, { masseBruteG: 3900, masseTrieeG: 1470 });
  const l4 = lotV2(4, { masseTrieeG: 300, cloture: 'Éliminé', motifCloture: 'Moisissure' });
  const mouvements = [mouvementV2(2, { identifiant: l3.identifiant, masseG: 342 })];
  return etatPretV2(classeurV2([l2, l3, l4], mouvements), options);
}

function ouvrir(type: TypeGesteOuvert, ligne: number, onFerme = vi.fn()) {
  gesteStore.getState().ouvrir(type, ligne);
  const rendu = render(<PanneauGeste ligne={ligne} onFerme={onFerme} />);
  return { ...rendu, onFerme };
}

beforeEach(() => {
  baseStore.setState({ etat: base(), db: {} as never });
  gesteStore.setState({ permission: () => ({ permis: true, raison: null }) } as never);
});

afterEach(() => {
  cleanup();
  ecriture.mockClear();
  gesteStore.setState(initial, true);
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, db: null, baseARelire: false });
  baseStore.setState({ assurerBaseAJour, ecritureEnCours: null });
});

describe('PanneauGeste : tri et masse triée', () => {
  it('montre le titre, les champs et les deux boutons du tri', () => {
    ouvrir('tri', 2);
    expect(screen.getByRole('heading', { name: 'Enregistrer le tri' })).toBeTruthy();
    expect(screen.getByLabelText('Masse triée (g)')).toBeTruthy();
    expect(screen.getByLabelText('Date de tri')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Annuler' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Enregistrer le tri' })).toBeTruthy();
  });

  it('la masse triée a son titre et son bouton', () => {
    ouvrir('masse_triee', 2);
    expect(screen.getByRole('heading', { name: 'Enregistrer la masse triée' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Enregistrer la masse triée' })).toBeTruthy();
  });

  it('place le focus sur la masse à l’ouverture', () => {
    ouvrir('tri', 2);
    expect(document.activeElement).toBe(screen.getByLabelText('Masse triée (g)'));
  });

  it('refuse 0 avec un message lié au champ et n’enregistre pas', () => {
    const valider = vi.fn();
    gesteStore.setState({ valider } as never);
    ouvrir('tri', 2);
    const champ = screen.getByLabelText('Masse triée (g)');
    fireEvent.change(champ, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le tri' }));
    const message = screen.getByText('Indiquez une masse triée en grammes supérieure à 0.');
    expect(champ.getAttribute('aria-invalid')).toBe('true');
    expect(champ.getAttribute('aria-describedby')).toContain(
      message.closest('p')?.getAttribute('id'),
    );
    expect(valider).not.toHaveBeenCalled();
  });

  it('enregistre quand le contrôle est prêt', () => {
    const valider = vi.fn().mockResolvedValue(null);
    gesteStore.setState({ valider } as never);
    ouvrir('tri', 2);
    fireEvent.change(screen.getByLabelText('Masse triée (g)'), { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le tri' }));
    expect(valider).toHaveBeenCalledTimes(1);
  });

  it('pendant l’enregistrement, le bouton est occupé et rien n’est affiché d’avance', () => {
    ouvrir('tri', 2);
    act(() => gesteStore.setState({ enregistrementEnCours: true }));
    const bouton = screen.getByRole('button', { name: 'Enregistrement…' });
    expect((bouton as HTMLButtonElement).disabled).toBe(true);
    expect(bouton.getAttribute('aria-busy')).toBe('true');
    expect((screen.getByRole('button', { name: 'Annuler' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(screen.queryByText(/enregistré/i)).toBeNull();
  });

  it('base en lecture seule : champs et bouton désactivés, raison écrite', () => {
    gesteStore.setState({
      permission: () => ({ permis: false, raison: 'Votre base est en lecture seule.' }),
    } as never);
    ouvrir('tri', 2);
    expect((screen.getByLabelText('Masse triée (g)') as HTMLInputElement).disabled).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Enregistrer le tri' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getByText('Votre base est en lecture seule.')).toBeTruthy();
  });

  it('affiche le refus du dernier enregistrement pour ce lot', () => {
    ouvrir('tri', 2);
    act(() =>
      gesteStore.setState({
        dernierResultat: {
          type: 'refus',
          message: 'Ce lot a déjà une masse triée : corrigez-la par un ajustement',
          ligne: 2,
        },
      }),
    );
    const alerte = screen.getAllByRole('alert').map((a) => a.textContent);
    expect(alerte.some((t) => t?.includes('déjà une masse triée'))).toBe(true);
  });

  it('issue incertaine : message, « Relire la base » et bouton d’action désactivé', () => {
    ouvrir('tri', 2);
    act(() =>
      gesteStore.setState({ bloqueJusquaRelecture: true, messageIncertain: 'Issue incertaine.' }),
    );
    expect(screen.getByText('Issue incertaine.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Enregistrer le tri' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('« Annuler » ferme le panneau et rend la main à la fiche', () => {
    const { onFerme } = ouvrir('tri', 2);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(gesteStore.getState().geste).toBeNull();
    expect(onFerme).toHaveBeenCalledTimes(1);
  });

  it('Échap ferme le panneau', () => {
    const { onFerme } = ouvrir('tri', 2);
    fireEvent.keyDown(screen.getByLabelText('Masse triée (g)'), { key: 'Escape' });
    expect(gesteStore.getState().geste).toBeNull();
    expect(onFerme).toHaveBeenCalledTimes(1);
  });

  it('ne rend rien sans geste ouvert ni pour une autre ligne', () => {
    gesteStore.getState().ouvrir('tri', 3);
    const { container } = render(<PanneauGeste ligne={2} onFerme={() => undefined} />);
    expect(container.querySelector('.panneau-geste')).toBeNull();
    gesteStore.setState({ geste: null });
    const autre = render(<PanneauGeste ligne={3} onFerme={() => undefined} />);
    expect(autre.container.querySelector('.panneau-geste')).toBeNull();
  });
});

describe('PanneauGeste : test et annulation de clôture', () => {
  it('Saisir un test : la valeur dépend du type', () => {
    ouvrir('test', 3);
    expect(screen.getByRole('heading', { name: 'Saisir un test' })).toBeTruthy();
    expect(screen.getByLabelText('Graines par gramme')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'germination' } });
    expect(screen.getByLabelText('Taux de germination (%)')).toBeTruthy();
    expect(screen.queryByLabelText('Graines par gramme')).toBeNull();
    expect(screen.getByLabelText('Date')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Enregistrer le test' })).toBeTruthy();
  });

  it('Annuler la clôture : confirmation en deux temps, puis enregistrement', () => {
    const valider = vi.fn().mockResolvedValue(null);
    gesteStore.setState({ valider } as never);
    ouvrir('annulation_cloture', 4);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler la clôture…' }));
    expect(valider).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        "La clôture reste écrite : la date d'annulation est ajoutée et le lot reprend son statut calculé.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Revenir' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: "Confirmer l'annulation" }));
    expect(gesteStore.getState().formulaire.confirmation).toBe(true);
    expect(valider).toHaveBeenCalledTimes(1);
  });

  it('« Revenir » défait la confirmation', () => {
    ouvrir('annulation_cloture', 4);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler la clôture…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Revenir' }));
    expect(screen.getByRole('button', { name: 'Annuler la clôture…' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: "Confirmer l'annulation" })).toBeNull();
  });
});

describe('PanneauGeste : formulaire validé par Entrée', () => {
  const formulaireDe = (nom: string): HTMLElement => screen.getByRole('form', { name: nom });
  const bouton = (name: string): HTMLButtonElement =>
    screen.getByRole('button', { name }) as HTMLButtonElement;
  const saisirMasse = (value: string): void => {
    fireEvent.change(screen.getByLabelText('Masse triée (g)'), { target: { value } });
  };

  it('le bouton d’action envoie le formulaire, une fois par envoi', () => {
    const valider = vi.fn().mockResolvedValue(null);
    gesteStore.setState({ valider } as never);
    ouvrir('tri', 2);
    saisirMasse('500');
    expect(bouton('Enregistrer le tri').type).toBe('submit');
    expect(bouton('Annuler').type).toBe('button');
    fireEvent.submit(formulaireDe('Enregistrer le tri'));
    expect(valider).toHaveBeenCalledTimes(1);
  });

  it('deux envois de suite : une seule écriture demandée, aucun refus affiché', async () => {
    baseStore.setState({ depot: {} as never, assurerBaseAJour: async () => 'ok' as const });
    ouvrir('tri', 2);
    saisirMasse('500');
    const formulaire = formulaireDe('Enregistrer le tri');
    // Un seul act : aucun rendu entre les deux envois, comme deux appuis rapprochés.
    await act(async () => {
      fireEvent.submit(formulaire);
      fireEvent.submit(formulaire);
    });
    expect(ecriture).toHaveBeenCalledTimes(1);
    expect(gesteStore.getState().dernierResultat).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('champ invalide : l’envoi montre l’erreur et n’enregistre pas', () => {
    const valider = vi.fn();
    gesteStore.setState({ valider } as never);
    ouvrir('tri', 2);
    saisirMasse('0');
    fireEvent.submit(formulaireDe('Enregistrer le tri'));
    expect(screen.getByText('Indiquez une masse triée en grammes supérieure à 0.')).toBeTruthy();
    expect(valider).not.toHaveBeenCalled();
  });

  it('lecture seule ou base à relire : l’envoi ne fait rien', () => {
    const valider = vi.fn();
    gesteStore.setState({
      valider,
      permission: () => ({ permis: false, raison: 'Votre base est en lecture seule.' }),
    } as never);
    ouvrir('tri', 2);
    fireEvent.submit(formulaireDe('Enregistrer le tri'));
    act(() =>
      gesteStore.setState({
        permission: () => ({ permis: true, raison: null }),
        bloqueJusquaRelecture: true,
      }),
    );
    saisirMasse('500');
    fireEvent.submit(formulaireDe('Enregistrer le tri'));
    expect(valider).not.toHaveBeenCalled();
  });

  it('Entrée maintenue est ignorée', () => {
    ouvrir('tri', 2);
    const champ = screen.getByLabelText('Masse triée (g)');
    expect(fireEvent.keyDown(champ, { key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(champ, { key: 'Enter', repeat: true })).toBe(false);
  });

  it('Annuler la clôture : l’envoi mène à la confirmation et ne confirme jamais', () => {
    const valider = vi.fn().mockResolvedValue(null);
    gesteStore.setState({ valider } as never);
    ouvrir('annulation_cloture', 4);
    const formulaire = formulaireDe('Annuler la clôture');
    const premier = bouton('Annuler la clôture…');
    fireEvent.submit(formulaire);
    expect(valider).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(bouton('Revenir'));
    fireEvent.submit(formulaire);
    expect(valider).not.toHaveBeenCalled();
    const confirmer = bouton("Confirmer l'annulation");
    // Un nœud neuf : le bouton pressé ne devient pas le bouton de confirmation.
    expect(confirmer).not.toBe(premier);
    expect(confirmer.type).toBe('button');
    fireEvent.click(confirmer);
    expect(valider).toHaveBeenCalledTimes(1);
  });

  it('le second clic d’un double clic ne confirme pas l’annulation', () => {
    const valider = vi.fn().mockResolvedValue(null);
    gesteStore.setState({ valider } as never);
    ouvrir('annulation_cloture', 4);
    fireEvent.submit(formulaireDe('Annuler la clôture'));
    fireEvent.click(bouton("Confirmer l'annulation"), { detail: 2 });
    expect(valider).not.toHaveBeenCalled();
    fireEvent.click(bouton("Confirmer l'annulation"), { detail: 1 });
    expect(valider).toHaveBeenCalledTimes(1);
  });

  it('« Revenir » rend le focus à « Annuler la clôture… »', () => {
    ouvrir('annulation_cloture', 4);
    fireEvent.submit(formulaireDe('Annuler la clôture'));
    fireEvent.click(bouton('Revenir'));
    expect(document.activeElement).toBe(bouton('Annuler la clôture…'));
  });

  it('modifier la date annule la confirmation sans déplacer le focus', () => {
    ouvrir('annulation_cloture', 4);
    fireEvent.submit(formulaireDe('Annuler la clôture'));
    const date = screen.getByLabelText('Date');
    date.focus();
    fireEvent.change(date, { target: { value: '2026-01-02' } });
    expect(screen.queryByRole('button', { name: "Confirmer l'annulation" })).toBeNull();
    expect(document.activeElement).toBe(date);
  });

  it('le bouton qui ferme dit « Revenir » dans « Annuler la clôture » seulement', () => {
    const { onFerme } = ouvrir('annulation_cloture', 4);
    expect(screen.queryByRole('button', { name: 'Annuler' })).toBeNull();
    fireEvent.click(bouton('Revenir'));
    expect(onFerme).toHaveBeenCalledTimes(1);
    cleanup();
    ouvrir('test', 3);
    expect(bouton('Annuler')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Revenir' })).toBeNull();
  });
});

describe('ChampLot paramétrable', () => {
  it('relie le libellé et le champ par l’id donné', () => {
    render(
      <ChampLot
        id="geste-destination"
        libelle="Fusionné dans"
        valeur=""
        desactive={false}
        onChange={() => undefined}
      />,
    );
    const champ = screen.getByLabelText('Fusionné dans');
    expect(champ.getAttribute('id')).toBe('geste-destination');
  });

  it('sans la prop, Entrée ne choisit rien (écran Sorties inchangé)', () => {
    const onChange = vi.fn();
    render(<ChampLot valeur="EXA" desactive={false} onChange={onChange} />);
    expect(document.querySelectorAll('.sortie-suggestion').length).toBeGreaterThan(0);
    const champ = screen.getByLabelText('Lot');
    champ.focus();
    expect(fireEvent.keyDown(champ, { key: 'Enter' })).toBe(true);
    expect(document.activeElement).toBe(champ);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('sans props : « Lot » et sortie-lot (écran Sorties inchangé)', () => {
    render(<ChampLot valeur="" desactive={false} onChange={() => undefined} />);
    expect(screen.getByLabelText('Lot').getAttribute('id')).toBe('sortie-lot');
  });
});

describe('PanneauGeste : focus après un refus, double clic sur « Revenir » (DR3-B2)', () => {
  it('le focus va au message de refus', () => {
    ouvrir('tri', 2);
    act(() => gesteStore.setState({ enregistrementEnCours: true } as never));
    act(() =>
      gesteStore.setState({
        enregistrementEnCours: false,
        dernierResultat: { type: 'refus', ligne: 2, message: 'Le lot a changé.' },
      } as never),
    );
    expect(document.activeElement).toBe(screen.getByRole('alert'));
    expect(document.activeElement?.textContent).toContain('Le lot a changé.');
  });

  it('le second clic d’un double clic sur « Revenir » ne ferme pas le panneau', () => {
    const { onFerme } = ouvrir('annulation_cloture', 4);
    fireEvent.click(screen.getByRole('button', { name: 'Revenir' }), { detail: 2 });
    expect(onFerme).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Revenir' }), { detail: 1 });
    expect(onFerme).toHaveBeenCalledTimes(1);
  });
});
