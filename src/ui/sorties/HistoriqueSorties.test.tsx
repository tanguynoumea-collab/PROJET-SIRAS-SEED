// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { MouvementV2 } from '../../domaine/modele/typesV2';
import type { MouvementAffiche } from '../../domaine/mouvements/annulation';
import { baseStore } from '../../store/baseStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { classeurV2, etatPretV2, lotV2, mouvementV2 } from '../../../tests/fabriques/baseDeTestV2';
import { BoutonAnnulerSortie } from './BoutonAnnulerSortie';
import { HistoriqueSorties } from './HistoriqueSorties';

const CLASSES_BOUTON = ['btn', 'btn-secondaire', 'lien-bouton', 'fiche-ligne'];
function attendreClassesBouton(container: HTMLElement): void {
  for (const b of Array.from(container.querySelectorAll('button'))) {
    const ok = CLASSES_BOUTON.some((c) => b.classList.contains(c));
    expect(ok, `bouton sans classe de bouton : « ${b.textContent ?? ''} »`).toBe(true);
  }
}

const ID = 'EXA-250001';

function mvt(ligne: number, extra: Partial<MouvementV2> = {}): MouvementV2 {
  return mouvementV2(ligne, {
    identifiant: ID,
    date: 46000 + ligne,
    masseG: 1,
    destination: 'Chantier X',
    ...extra,
  });
}

let annuler: ReturnType<typeof vi.fn<(mouvement: MouvementAffiche) => Promise<null>>>;

beforeEach(() => {
  annuler = vi.fn(() => Promise.resolve(null));
  sortiesStore.setState({
    annuler,
    enregistrementEnCours: null,
    permission: () => ({ permis: true, raison: null }),
  });
  useUiStore.setState({ ecran: 'sorties', ligneLot: null, ficheOuverte: null });
});
afterEach(() => {
  cleanup();
  baseStore.setState({ etat: { statut: 'chargement' } });
});

function poser(mouvements: MouvementV2[]): void {
  baseStore.setState({ etat: etatPretV2(classeurV2([lotV2(1)], mouvements)) });
}

describe('BoutonAnnulerSortie', () => {
  it('demande une confirmation avant d’annuler', () => {
    render(<BoutonAnnulerSortie mouvement={mvt(7)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(annuler).not.toHaveBeenCalled();
    expect(screen.getByText(/Annuler ce mouvement \?/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Revenir' }));
    expect(annuler).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Annuler' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    fireEvent.click(screen.getByRole('button', { name: "Confirmer l'annulation" }));
    expect(annuler).toHaveBeenCalledTimes(1);
    expect(annuler).toHaveBeenCalledWith(mvt(7));
  });

  it('le second clic d’un double clic ne confirme pas', () => {
    render(<BoutonAnnulerSortie mouvement={mvt(7)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }), { detail: 1 });
    const confirmer = screen.getByRole('button', { name: "Confirmer l'annulation" });
    fireEvent.click(confirmer, { detail: 2 });
    expect(annuler).not.toHaveBeenCalled();
    fireEvent.click(confirmer, { detail: 1 });
    expect(annuler).toHaveBeenCalledTimes(1);
  });

  it('le focus passe à « Revenir », puis revient à « Annuler »', () => {
    render(<BoutonAnnulerSortie mouvement={mvt(7)} />);
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    const revenir = screen.getByRole('button', { name: 'Revenir' });
    expect(document.activeElement).toBe(revenir);
    fireEvent.click(revenir);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Annuler' }));
  });

  it('affiche « Annulation… » désactivé pendant l’enregistrement', () => {
    sortiesStore.setState({ enregistrementEnCours: 7 });
    render(<BoutonAnnulerSortie mouvement={mvt(7)} />);
    const b = screen.getByRole('button', { name: 'Annulation…' }) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
  });

  it('est désactivé avec la raison si la permission est refusée', () => {
    sortiesStore.setState({ permission: () => ({ permis: false, raison: 'Pas de db' }) });
    render(<BoutonAnnulerSortie mouvement={mvt(7)} />);
    const b = screen.getByRole('button', { name: 'Annuler' }) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    expect(b.title).toBe('Pas de db');
  });
});

describe('HistoriqueSorties : Derniers mouvements', () => {
  it('montre 20 mouvements triés par ligne décroissante puis les 5 autres', () => {
    poser(Array.from({ length: 25 }, (_, i) => mvt(i + 2)));
    const { container } = render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    expect(screen.getByRole('heading', { name: 'Derniers mouvements' })).toBeTruthy();
    const lignes = container.querySelectorAll('tbody tr');
    expect(lignes.length).toBe(20);
    fireEvent.click(screen.getByRole('button', { name: 'Afficher plus' }));
    expect(container.querySelectorAll('tbody tr').length).toBe(25);
    attendreClassesBouton(container);
  });

  it('une ligne : type, lot cliquable, date, masse signée, mention brut', () => {
    poser([
      mvt(2, { masseG: 250, date: 46000 }),
      mvt(3, { typeMouvement: "ajustement d'inventaire", masseG: -92, destination: null }),
      mvt(4, { masseG: 30, porteSur: 'brut' }),
    ]);
    const { container } = render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    const texte = container.textContent ?? '';
    expect(texte).toContain('Sortie chantier');
    expect(texte).toContain("Ajustement d'inventaire");
    expect(texte).toMatch(/−\s250\sg/);
    expect(texte).toMatch(/\+\s92\sg/);
    expect(texte).toMatch(/−\s30\sg \(brut\)/);
    fireEvent.click(screen.getAllByRole('button', { name: ID })[0] as HTMLElement);
    expect(useUiStore.getState().ecran).toBe('stock');
    expect(useUiStore.getState().ligneLot).toBe(1);
  });

  it('mouvement sans lot rattaché : « Mouvement historique non rattaché », sans lien ni bouton', () => {
    poser([mvt(2, { identifiant: null }), mvt(3, { identifiant: 'ZZZ-000000' })]);
    const { container } = render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    expect(screen.getAllByText('Mouvement historique non rattaché').length).toBe(2);
    expect(container.querySelectorAll('svg').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Annuler' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'ZZZ-000000' })).toBeNull();
  });

  it('classe les lignes selon leur état d’annulation (rectification migrée comprise)', () => {
    poser([
      mvt(2, { masseG: 5, date: 46000 }),
      mvt(3, { masseG: -5, remarques: 'Annule la sortie du 11/12/2025', date: 46001 }),
      mvt(4, { masseG: -5, remarques: 'Annule le mouvement du 11/12/2025', date: 46002 }),
      mvt(5, { masseG: 7, date: 46003 }),
    ]);
    const { container } = render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    const texte = container.textContent ?? '';
    expect(texte).toContain('Annulation');
    expect(screen.getAllByRole('button', { name: 'Annuler' }).length).toBeGreaterThan(0);
    attendreClassesBouton(container);
  });

  it('une sortie annulable propose Annuler, un ajustement non', () => {
    poser([mvt(2), mvt(3, { typeMouvement: "ajustement d'inventaire", masseG: 4 })]);
    const { container } = render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    const lignes = Array.from(container.querySelectorAll('tbody tr'));
    const ligneDe = (texte: string): HTMLElement =>
      lignes.find((l) => (l.textContent ?? '').includes(texte)) as HTMLElement;
    expect(
      within(ligneDe('Sortie chantier')).getByRole('button', { name: 'Annuler' }),
    ).toBeTruthy();
    expect(
      within(ligneDe("Ajustement d'inventaire")).queryByRole('button', { name: 'Annuler' }),
    ).toBeNull();
  });

  it('sans mouvement : message et bouton Nouveau mouvement', () => {
    poser([]);
    const onNouvelle = vi.fn();
    const { container } = render(<HistoriqueSorties onNouvelleSortie={onNouvelle} />);
    expect(screen.getByText('Aucun mouvement enregistré.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Nouveau mouvement' }));
    expect(onNouvelle).toHaveBeenCalledTimes(1);
    attendreClassesBouton(container);
  });
});

describe('base relue entre « Annuler » et la confirmation (10.1 D-14)', () => {
  const [a, c] = [mvt(2, { masseG: 5 }), mvt(3, { masseG: 7 })];

  it('c’est le mouvement du premier clic qui est transmis', () => {
    poser([a, c]);
    render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    // Lignes affichées de la plus récente à la plus ancienne : le second bouton est celui de 5 g.
    fireEvent.click(screen.getAllByRole('button', { name: 'Annuler' })[1] as HTMLElement);
    act(() => poser([mvt(2, { masseG: 7 }), mvt(3, { masseG: 5 })]));
    fireEvent.click(screen.getByRole('button', { name: "Confirmer l'annulation" }));
    expect(annuler).toHaveBeenCalledTimes(1);
    expect(annuler).toHaveBeenCalledWith(a);
  });

  it('« Revenir » puis « Annuler » : le mouvement alors affiché est retenu', () => {
    poser([a, c]);
    render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Annuler' })[1] as HTMLElement);
    const remplacant = mvt(2, { masseG: 7 });
    act(() => poser([remplacant, mvt(3, { masseG: 5 })]));
    fireEvent.click(screen.getByRole('button', { name: 'Revenir' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Annuler' })[1] as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: "Confirmer l'annulation" }));
    expect(annuler).toHaveBeenCalledWith(remplacant);
  });

  it('une relecture qui ne change rien laisse la confirmation et le focus en place', () => {
    poser([a, c]);
    render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Annuler' })[1] as HTMLElement);
    const confirmer = screen.getByRole('button', { name: "Confirmer l'annulation" });
    confirmer.focus();
    act(() => poser([{ ...a }, { ...c }]));
    expect(document.activeElement).toBe(confirmer);
  });
});

describe('mouvements en cartes quand la place manque (DR3-B1)', () => {
  const css = readFileSync('src/ui/sorties/sorties.css', 'utf8').replaceAll('\r\n', '\n');

  it('garde les rôles du tableau, que la mise en cartes retirerait', () => {
    poser([mvt(2)]);
    const { container } = render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    expect(container.querySelector('.mouvements > table')?.getAttribute('role')).toBe('table');
    for (const [balise, role] of [
      ['tr', 'row'],
      ['th', 'columnheader'],
      ['td', 'cell'],
    ] as const) {
      const elements = Array.from(container.querySelectorAll(balise));
      expect(elements.length).toBeGreaterThan(0);
      expect(elements.every((e) => e.getAttribute('role') === role)).toBe(true);
    }
  });

  it('chaque colonne a sa place dans la carte', () => {
    poser([mvt(2)]);
    const { container } = render(<HistoriqueSorties onNouvelleSortie={() => undefined} />);
    const bloc = css.slice(css.indexOf('@container (max-width: 899px)'));
    for (const td of Array.from(container.querySelectorAll('td'))) {
      const classe = Array.from(td.classList).find((c) => c.startsWith('mvt-')) ?? 'aucune';
      expect(bloc).toContain(`.${classe} {\n    grid-area: ${classe.replace('mvt-', '')};`);
    }
  });

  it('la confirmation garde sa marge au-dessus de la barre d’onglets', () => {
    const debut = css.indexOf('\n.sortie-confirmation {');
    expect(css.slice(debut, css.indexOf('}', debut))).toContain('scroll-margin-bottom: 80px');
  });
});
