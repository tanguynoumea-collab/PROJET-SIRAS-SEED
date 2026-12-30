// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { act } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { especeStore } from '../../store/especeStore';
import { gesteStore } from '../../store/gesteStore';
import { MESSAGE_ATTENDRE_ECRITURE, MESSAGE_REFUS_EN_ATTENTE } from '../../store/messages';
import { useUiStore } from '../../store/uiStore';
import { sortiesStore } from '../../store/sortiesStore';
import { enregistrerGeste, type IssueGeste } from '../../base/enregistrerGeste';
import { lirePhotoLot } from '../../base/photos';
import { construireFicheLot } from '../../domaine/fiche/ficheLot';
import type { BaseChargee } from '../../base/types';
import {
  classeurV2,
  etatPretV2,
  lotV2,
  mouvementV2,
  testV2,
} from '../../../tests/fabriques/baseDeTestV2';
import { EcranStock } from './EcranStock';
import { FicheLotVue } from './FicheLotVue';

vi.mock('../../base/photos');
vi.mock('../../base/enregistrerGeste', async (original) => ({
  ...(await original<typeof import('../../base/enregistrerGeste')>()),
  enregistrerGeste: vi.fn(),
}));
// Vraie construction, sauf dans le seul test qui demande une fiche sans aucun geste.
vi.mock('../../domaine/fiche/ficheLot', async (original) => {
  const reel = await original<typeof import('../../domaine/fiche/ficheLot')>();
  return { ...reel, construireFicheLot: vi.fn(reel.construireFicheLot) };
});
const photo = vi.mocked(lirePhotoLot);
const gesteInitial = gesteStore.getState();

beforeEach(() => {
  photo.mockResolvedValue(null);
  baseStore.setState({ db: {} as never });
  permettre(true);
  gesteStore.setState({ permission: () => ({ permis: true, raison: null }) } as never);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
  gesteStore.setState(gesteInitial, true);
  especeStore.setState(especeStore.getInitialState(), true);
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, db: null, baseARelire: false });
  baseStore.setState({ ecritureEnCours: null });
  useUiStore.getState().aller('stock');
});

const permettre = (permis: boolean, raison: string | null = null): void =>
  sortiesStore.setState({ permission: () => ({ permis, raison }) } as never);

const sansEspaces = (s: string | null | undefined): string => (s ?? '').replace(/\s/g, '');

// Ligne 2 Disponible (restant 1 128 g), 3 À trier, 4 Épuisé, 5 Éliminé.
function base(options: { repli?: boolean } = {}) {
  const l2 = lotV2(2, { numeroLot: '250101', masseBruteG: 3900, masseTrieeG: 1470 });
  const l3 = lotV2(3, { masseBruteG: 800, masseTrieeG: null });
  const l4 = lotV2(4, { masseTrieeG: 100 });
  const l5 = lotV2(5, { cloture: 'Éliminé' });
  const mouvements = [
    mouvementV2(2, { identifiant: l2.identifiant, masseG: 342 }),
    mouvementV2(3, { identifiant: l2.identifiant, masseG: 10, porteSur: 'brut' }),
    mouvementV2(4, { identifiant: l4.identifiant, masseG: 100 }),
  ];
  const tests = [
    testV2(2, { identifiant: l2.identifiant, type: 'comptage', grainesParGramme: 69 }),
    testV2(3, {
      identifiant: l2.identifiant,
      type: 'germination',
      grainesParGramme: null,
      tauxGermination: 0.72,
    }),
  ];
  return etatPretV2(classeurV2([l2, l3, l4, l5], mouvements, tests), options);
}

describe('FicheLotVue (format 2)', () => {
  it('Disponible : pas de tampon, restant, masses, graines, sortie et menu', () => {
    baseStore.setState({ etat: base() });
    const ouvrir = vi.fn();
    useUiStore.setState({ ouvrirSortie: ouvrir });
    const { container } = render(<FicheLotVue ligne={2} />);
    expect(container.querySelector('.tampon')).toBeNull();
    expect(screen.getByText('Stock restant (trié)')).toBeTruthy();
    const texte = sansEspaces(container.textContent);
    expect(texte).toContain('1128g');
    expect(texte).toContain('Massebrute3900g');
    expect(texte).toContain('Massetriée1470g');
    expect(texte).toContain('≈77832graines');
    const sortie = screen.getByRole('button', { name: 'Enregistrer une sortie' });
    fireEvent.click(sortie);
    expect(ouvrir).toHaveBeenCalledWith(2);
    expect(screen.getByRole('button', { name: 'Autres actions' })).toBeTruthy();
    expect(screen.getByText('Germination · dernier')).toBeTruthy();
    expect(screen.getByText('72 %')).toBeTruthy();
  });

  it('permission refusée : bouton désactivé et raison affichée', () => {
    permettre(false, 'Base indisponible.');
    baseStore.setState({ etat: base() });
    render(<FicheLotVue ligne={2} />);
    const bouton = screen.getByRole('button', { name: 'Enregistrer une sortie' });
    expect((bouton as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Base indisponible.')).toBeTruthy();
  });

  // Changement de règle D-10 (14/12/2026) : un lot À trier offre « Enregistrer le tri » et le menu.
  it('À trier : tampon, action principale de tri, menu, pastille « pas encore trié »', () => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={3} />);
    expect(container.querySelector('.tampon')?.textContent).toBe('À TRIER');
    expect(screen.queryByRole('button', { name: 'Enregistrer une sortie' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Enregistrer le tri' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Autres actions' })).toBeTruthy();
    expect(screen.queryByText("Ce lot n'est pas encore trié.")).toBeNull();
    expect(screen.getByText('pas encore trié')).toBeTruthy();
    expect(screen.getByText('Aucun mouvement')).toBeTruthy();
    expect(screen.getByText('Aucun test')).toBeTruthy();
  });

  it('Épuisé : tampon, texte « Lot épuisé le », menu présent', () => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={4} />);
    expect(container.querySelector('.tampon')?.textContent).toBe('ÉPUISÉ');
    expect(screen.getByText(/Lot épuisé le/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Autres actions' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Enregistrer une sortie' })).toBeNull();
  });

  // Changement de règle D-10 (14/12/2026) : un lot clôturé offre « Annuler la clôture… » seul.
  it('Éliminé : tampon, menu réduit à l’annulation de clôture, pas de bouton de test', () => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={5} />);
    expect(container.querySelector('.tampon')?.textContent).toBe('ÉLIMINÉ');
    fireEvent.click(screen.getByRole('button', { name: 'Autres actions' }));
    expect(screen.getAllByRole('menuitem').map((e) => e.textContent)).toEqual([
      'Annuler la clôture…',
    ]);
    expect(screen.queryByRole('button', { name: 'Saisir un test' })).toBeNull();
    expect(screen.getByText('Lot clôturé : Éliminé.')).toBeTruthy();
  });

  it('contrôles repliés sans contrôle, fiche d’origine repliée', () => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={2} />);
    const details = container.querySelectorAll('details');
    expect(details).toHaveLength(2);
    expect((details[0] as HTMLDetailsElement).open).toBe(false);
    expect((details[1] as HTMLDetailsElement).open).toBe(false);
    expect(screen.getByText('Aucun contrôle signalé.')).toBeTruthy();
  });

  it('le bloc Tests offre « Saisir un test », même à vide', () => {
    baseStore.setState({ etat: base() });
    render(<FicheLotVue ligne={3} />);
    fireEvent.click(screen.getByRole('button', { name: 'Saisir un test' }));
    expect(gesteStore.getState().geste).toEqual({ type: 'test', ligne: 3 });
    expect(screen.getByRole('heading', { name: 'Saisir un test' })).toBeTruthy();
  });

  it('le panneau remplace le bloc d’actions ; Annuler rend le focus au bouton d’origine', async () => {
    baseStore.setState({ etat: base() });
    render(<FicheLotVue ligne={3} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le tri' }));
    expect(gesteStore.getState().geste).toEqual({ type: 'tri', ligne: 3 });
    expect(screen.getByRole('heading', { name: 'Enregistrer le tri' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Autres actions' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(gesteStore.getState().geste).toBeNull();
    const bouton = screen.getByRole('button', { name: 'Enregistrer le tri' });
    await vi.waitFor(() => expect(document.activeElement).toBe(bouton));
  });

  // DR2-B2 : après un geste enregistré, le focus ne reste pas sur BODY.
  const succes = (ligne: number) =>
    gesteStore.setState({
      geste: null,
      dernierResultat: { type: 'succes', message: 'Tri enregistré.', ligne },
    });

  it('tri réussi : le focus va à la nouvelle action principale', async () => {
    baseStore.setState({ etat: base() });
    render(<FicheLotVue ligne={3} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le tri' }));
    act(() => {
      const l2 = lotV2(2, { numeroLot: '250101', masseBruteG: 3900, masseTrieeG: 1470 });
      const l3 = lotV2(3, { masseBruteG: 800, masseTrieeG: 500 });
      baseStore.setState({ etat: etatPretV2(classeurV2([l2, l3], [], [])) });
      succes(3);
    });
    const bouton = await screen.findByRole('button', { name: 'Enregistrer une sortie' });
    await waitFor(() => expect(document.activeElement).toBe(bouton));
  });

  it('clôture réussie sans action principale : le focus va au message de succès', async () => {
    baseStore.setState({ etat: base() });
    render(<FicheLotVue ligne={2} />);
    act(() => {
      gesteStore.getState().ouvrir('cloture', 2);
    });
    act(() => {
      const l2 = lotV2(2, {
        numeroLot: '250101',
        masseBruteG: 3900,
        masseTrieeG: 1470,
        cloture: 'Éliminé',
      });
      baseStore.setState({ etat: etatPretV2(classeurV2([l2], [], [])) });
      succes(2);
    });
    const message = await screen.findByRole('status');
    await waitFor(() => expect(document.activeElement).toBe(message));
    expect(message.tabIndex).toBe(-1);
  });

  it('tri réussi pendant une recherche dans le Stock : le focus reste dans la recherche', async () => {
    baseStore.setState({ etat: base() });
    useUiStore.getState().ouvrirLot(3);
    render(<EcranStock />);
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le tri' }));
    const recherche = screen.getByRole('searchbox');
    recherche.focus();
    act(() => {
      const l3 = lotV2(3, { masseBruteG: 800, masseTrieeG: 500 });
      baseStore.setState({ etat: etatPretV2(classeurV2([l3], [], [])) });
      succes(3);
    });
    await screen.findByRole('button', { name: 'Enregistrer une sortie' });
    await act(() => new Promise((r) => setTimeout(r, 10)));
    expect(document.activeElement).toBe(recherche);
    expect(screen.getByText('Tri enregistré.')).toBeTruthy();
  });

  it('un succès déjà présent au montage ne vole pas le focus', async () => {
    baseStore.setState({ etat: base() });
    succes(3);
    render(<FicheLotVue ligne={3} />);
    await new Promise((r) => setTimeout(r, 10));
    expect(document.activeElement).toBe(document.body);
  });

  it('lot sans masse : « Enregistrer la masse triée »', () => {
    const l = lotV2(2, { masseBruteG: null, masseTrieeG: null });
    baseStore.setState({ etat: etatPretV2(classeurV2([l], [], [])) });
    render(<FicheLotVue ligne={2} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la masse triée' }));
    expect(gesteStore.getState().geste).toEqual({ type: 'masse_triee', ligne: 2 });
  });

  it('permission refusée : le bouton de tri est désactivé', () => {
    permettre(false, 'Base indisponible.');
    baseStore.setState({ etat: base() });
    render(<FicheLotVue ligne={3} />);
    const b = screen.getByRole('button', { name: 'Enregistrer le tri' });
    expect((b as HTMLButtonElement).disabled).toBe(true);
  });

  it('le geste ouvert sur une autre ligne est fermé', () => {
    baseStore.setState({ etat: base() });
    gesteStore.getState().ouvrir('tri', 4);
    render(<FicheLotVue ligne={3} />);
    expect(gesteStore.getState().geste).toBeNull();
  });

  it('une masse triée valide fait pâlir le tampon', () => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={3} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le tri' }));
    expect(container.querySelector('.tampon-sortant')).toBeNull();
    fireEvent.change(screen.getByLabelText('Masse triée (g)'), { target: { value: '500' } });
    expect(container.querySelector('.tampon-sortant')).not.toBeNull();
  });

  it('après un tri enregistré, le tampon tombe 400 ms puis disparaît', () => {
    vi.useFakeTimers();
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={3} />);
    expect(container.querySelector('.tampon')?.textContent).toBe('À TRIER');
    act(() => {
      baseStore.setState({
        etat: etatPretV2(
          classeurV2(
            [
              lotV2(2, { numeroLot: '250101', masseBruteG: 3900, masseTrieeG: 1470 }),
              lotV2(3, { masseBruteG: 800, masseTrieeG: 500 }),
            ],
            [],
            [],
          ),
        ),
      });
      gesteStore.setState({
        dernierResultat: { type: 'succes', message: 'Tri enregistré.', ligne: 3 },
      });
    });
    expect(container.querySelector('.tampon-tombe')?.textContent).toBe('À TRIER');
    expect(screen.getByRole('status').textContent).toBe('Tri enregistré.');
    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(container.querySelector('.tampon')).toBeNull();
  });

  it('clôture annulée : note affichée, pas de « Clôturer le lot… »', () => {
    const l = lotV2(2, { cloture: 'Éliminé', clotureAnnulee: 46010 });
    baseStore.setState({ etat: etatPretV2(classeurV2([l], [], [])) });
    render(<FicheLotVue ligne={2} />);
    expect(
      screen.getByText(
        'Cette clôture a été annulée. Pour clôturer à nouveau ce lot, demandez à Tanguy.',
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Autres actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Clôturer le lot…' })).toBeNull();
  });

  it('photo absente : message ; photo présente : image puis indisponible', async () => {
    baseStore.setState({ etat: base() });
    const { unmount } = render(<FicheLotVue ligne={2} />);
    expect(await screen.findByText("Pas de photo pour ce lot (saisi avant l'app)")).toBeTruthy();
    unmount();
    photo.mockResolvedValue({ assetId: 'abc' });
    render(<FicheLotVue ligne={2} />);
    const img = await screen.findByRole('img', { hidden: true });
    expect(img.getAttribute('src')).toBe('/_blob/abc');
    fireEvent.error(img);
    await waitFor(() =>
      expect(screen.getByText(/Photo indisponible pour le moment\./)).toBeTruthy(),
    );
  });

  it('ligne inexistante : message et retour', () => {
    baseStore.setState({ etat: base() });
    render(<FicheLotVue ligne={999} />);
    expect(screen.getByText("Ce lot n'existe plus dans votre base.")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retour à la liste' }));
    expect(location.hash).toBe('#stock');
  });

  it('base à relire ou en repli : relecture proposée, lot non déclaré disparu', () => {
    baseStore.setState({ etat: base(), baseARelire: true });
    const { unmount } = render(<FicheLotVue ligne={999} />);
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
    expect(screen.queryByText(/n'existe plus/)).toBeNull();
    unmount();
    baseStore.setState({ etat: base({ repli: true }), baseARelire: false });
    render(<FicheLotVue ligne={999} />);
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
  });

  it('« Renseignements » après Tests et avant Contrôles, « Fusionné dans » ouvre le lot', () => {
    const l2 = lotV2(2, { cloture: 'Fusionné', fusionneDans: 'EXA-250003', nombreSacs: 2 });
    const l3 = lotV2(3);
    baseStore.setState({ etat: etatPretV2(classeurV2([l2, l3], [], [])) });
    const { container } = render(<FicheLotVue ligne={2} />);
    const titre = screen.getByRole('heading', { level: 3, name: 'Renseignements' });
    const tests = screen.getByRole('heading', { name: 'Tests (0)' });
    const controles = container.querySelector('details')!;
    const suit = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(tests.compareDocumentPosition(titre) & suit).toBeTruthy();
    expect(titre.compareDocumentPosition(controles) & suit).toBeTruthy();
    expect(container.querySelectorAll('details')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le lot EXA-250003' }));
    expect(location.hash).toBe('#stock/l3');
    // Le lien pressé disparaît : le focus reste dans la fiche.
    expect(document.activeElement).toBe(screen.getByRole('article'));
  });

  it('lot sans renseignement : pas de bloc ; lot épuisé : aucun nombre de graines', () => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={4} />);
    expect(screen.queryByRole('heading', { name: 'Renseignements' })).toBeNull();
    expect(container.textContent).not.toMatch(/≈/);
  });

  it('le panneau s’ouvre sous l’étiquette et « Voir l’espèce », avant le bloc Stock (D-05)', () => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={3} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le tri' }));
    const ordre = [
      container.querySelector('.etiquette')!,
      screen.getByRole('button', { name: "Voir l'espèce" }),
      screen.getByRole('form', { name: 'Enregistrer le tri' }),
      screen.getByRole('region', { name: 'Stock' }),
    ];
    ordre.slice(1).forEach((suivant, i) => {
      expect(
        ordre[i]!.compareDocumentPosition(suivant) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
    expect(container.querySelector('.fiche-actions')).toBeNull();
  });

  const etiquette = (c: HTMLElement): string =>
    sansEspaces(c.querySelector('.etiquette')!.textContent);

  it.each([
    ['tri', 'Enregistrer le tri', 800],
    ['masse_triee', 'Enregistrer la masse triée', null],
  ] as const)('%s : l’étiquette suit la masse saisie (D-05)', (_type, bouton, brute) => {
    const l = lotV2(2, { masseBruteG: brute, masseTrieeG: null });
    baseStore.setState({ etat: etatPretV2(classeurV2([l], [], [])) });
    const { container } = render(<FicheLotVue ligne={2} />);
    fireEvent.click(screen.getByRole('button', { name: bouton }));
    const saisir = (value: string): void => {
      fireEvent.change(screen.getByLabelText('Masse triée (g)'), { target: { value } });
    };
    expect(etiquette(container)).not.toContain('Massetriée');
    for (const illisible of ['5x', '', '0']) {
      saisir('500');
      expect(etiquette(container)).toContain('Massetriée500g');
      saisir(illisible);
      expect(etiquette(container)).not.toContain('Massetriée');
    }
  });

  it.each(['test', 'cloture'] as const)('%s : jamais de masse sur l’étiquette', (type) => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={2} />);
    act(() => {
      gesteStore.getState().ouvrir(type, 2);
      gesteStore.getState().modifier({ masseTexte: '500' });
    });
    expect(etiquette(container)).not.toContain('Massetriée');
  });

  it('panneau ouvert : pas de « Saisir un test » dans le bloc Tests ; Annuler le rend et le vise', async () => {
    baseStore.setState({ etat: base() });
    render(<FicheLotVue ligne={3} />);
    fireEvent.click(screen.getByRole('button', { name: 'Saisir un test' }));
    expect(screen.queryByRole('button', { name: 'Saisir un test' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    const bouton = screen.getByRole('button', { name: 'Saisir un test' });
    await vi.waitFor(() => expect(document.activeElement).toBe(bouton));
  });

  it("l'écran Stock affiche la fiche de la ligne ouverte", () => {
    baseStore.setState({ etat: base() });
    useUiStore.getState().ouvrirLot(2);
    render(<EcranStock />);
    expect(screen.getByRole('article')).toBeTruthy();
    expect(location.hash).toBe('#stock/l2');
  });
});

describe('FicheLotVue : geste gardé après un refus (10.1 D-03)', () => {
  const VERROU = 'Un autre onglet enregistre : réessayez dans un instant.';
  const panneau = () => screen.queryByRole('form', { name: 'Enregistrer le tri' });

  /** Les lots des lignes 3 et 6, tous deux À trier, dans l'un ou l'autre ordre. */
  function deuxLots(inverses = false, seq = 1): BaseChargee {
    const a = { identifiant: 'EXA-250003', masseTrieeG: null };
    const b = { identifiant: 'EXA-250006', masseTrieeG: null };
    const e = etatPretV2(
      classeurV2([lotV2(3, inverses ? b : a), lotV2(6, inverses ? a : b)], [], []),
    );
    if (e.statut !== 'pret') throw new Error('état prêt attendu');
    return { ...e.base, seq, seqPointeur: seq };
  }

  function ouvrirEtSaisir(): void {
    baseStore.setState({ depot: {} as never, ecritureEnCours: null });
    baseStore.getState().remplacer(deuxLots());
    useUiStore.getState().ouvrirLot(3);
    render(<EcranStock />);
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le tri' }));
    fireEvent.change(screen.getByLabelText('Masse triée (g)'), { target: { value: '500' } });
  }

  const attendreGesteDeA = (): void => {
    const s = gesteStore.getState();
    expect(s.geste).toEqual({ type: 'tri', ligne: 3 });
    expect(s.lotGeste).toBe('EXA-250003');
    expect(s.formulaire.masseTexte).toBe('500');
    expect(s.dernierResultat).toMatchObject({ type: 'refus', ligne: 3 });
  };

  it('refus reçu pendant qu’un autre lot est ouvert : geste et formulaire gardés', async () => {
    let finir!: (issue: IssueGeste) => void;
    vi.mocked(enregistrerGeste).mockReturnValue(
      new Promise<IssueGeste>((resoudre) => (finir = resoudre)),
    );
    ouvrirEtSaisir();
    let envoi!: Promise<IssueGeste | null>;
    await act(async () => {
      envoi = gesteStore.getState().valider();
    });
    act(() => useUiStore.getState().ouvrirLot(6));
    await act(async () => {
      finir({
        type: 'refusee',
        code: 'base_modifiee',
        message: 'Votre base a changé.',
        baseRelue: deuxLots(false, 2),
      });
      await envoi;
    });
    attendreGesteDeA();
    expect(panneau()).toBeNull();
    act(() => useUiStore.getState().ouvrirLot(3));
    expect(screen.getByLabelText<HTMLInputElement>('Masse triée (g)').value).toBe('500');
  });

  it('base réordonnée après un refus : l’autre lot sans le panneau, saisie gardée', async () => {
    vi.mocked(enregistrerGeste).mockResolvedValue({
      type: 'refusee',
      code: 'verrou_occupe',
      message: VERROU,
    });
    ouvrirEtSaisir();
    await act(async () => {
      await gesteStore.getState().valider();
    });
    expect(panneau()).toBeTruthy();
    act(() => {
      baseStore.getState().remplacer(deuxLots(true, 2));
    });
    expect(panneau()).toBeNull();
    attendreGesteDeA();
  });

  it('base réordonnée sans refus en attente : le geste est fermé', () => {
    ouvrirEtSaisir();
    act(() => {
      baseStore.getState().remplacer(deuxLots(true, 2));
    });
    expect(panneau()).toBeNull();
    expect(gesteStore.getState().geste).toBeNull();
  });
});

describe('FicheLotVue : les gestes d’un autre lot attendent (10.1 D-04)', () => {
  const bouton = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
  const raisons = (texte: string) => screen.queryAllByText(texte);
  /** Ce que le lecteur d'écran lit en plus du nom. */
  const description = (e: HTMLElement): string | undefined =>
    document.getElementById(e.getAttribute('aria-describedby') ?? '')?.textContent ?? undefined;

  /** Le geste du lot A (ligne 3), refusé ou en cours d'écriture. */
  function gesteDeA(attente: 'refus' | 'ecriture'): void {
    gesteStore.getState().ouvrir('tri', 3);
    gesteStore.getState().modifier({ masseTexte: '500' });
    gesteStore.setState(
      attente === 'refus'
        ? { dernierResultat: { type: 'refus', message: 'Base occupée.', ligne: 3 } }
        : { enregistrementEnCours: true },
    );
  }

  /** A en ligne 3, B en ligne 6 (ou l'inverse) ; 7 sans masse, 8 épuisé, 9 clôturé, 2 disponible. */
  function lots(inverses = false, seq = 1): BaseChargee {
    const a = { identifiant: 'EXA-250003', masseTrieeG: null };
    const b = { identifiant: 'EXA-250006', masseTrieeG: null };
    const e = etatPretV2(
      classeurV2(
        [
          lotV2(2),
          lotV2(3, inverses ? b : a),
          lotV2(6, inverses ? a : b),
          lotV2(7, { masseBruteG: null, masseTrieeG: null }),
          lotV2(8, { masseTrieeG: 100 }),
          lotV2(9, { cloture: 'Éliminé' }),
        ],
        [mouvementV2(2, { identifiant: 'EXA-250008', masseG: 100 })],
      ),
    );
    if (e.statut !== 'pret') throw new Error('état prêt attendu');
    return { ...e.base, seq, seqPointeur: seq };
  }

  beforeEach(() => {
    baseStore.getState().remplacer(lots());
  });

  it.each([
    ['refus', MESSAGE_REFUS_EN_ATTENTE],
    ['ecriture', MESSAGE_ATTENDRE_ECRITURE],
  ] as const)('%s sur A : les gestes de B sont désactivés, raison écrite', (attente, raison) => {
    gesteDeA(attente);
    render(<FicheLotVue ligne={6} />);
    for (const nom of ['Enregistrer le tri', 'Saisir un test']) {
      expect(bouton(nom).disabled).toBe(true);
      expect(description(bouton(nom))).toBe(raison);
    }
    // Une fois à côté des actions, une fois à côté de « Saisir un test ».
    expect(raisons(raison)).toHaveLength(2);
    fireEvent.click(bouton('Autres actions'));
    const cloturer = screen.getByRole('menuitem', { name: 'Clôturer le lot…' });
    expect(cloturer.getAttribute('aria-disabled')).toBe('true');
    expect(description(cloturer)).toBe(raison);
    expect(gesteStore.getState().geste).toEqual({ type: 'tri', ligne: 3 });
  });

  it('lot sans masse : « Enregistrer la masse triée » désactivé aussi', () => {
    gesteDeA('refus');
    render(<FicheLotVue ligne={7} />);
    expect(bouton('Enregistrer la masse triée').disabled).toBe(true);
  });

  it('« Enregistrer une sortie » n’est pas un geste : il reste actif', () => {
    gesteDeA('refus');
    render(<FicheLotVue ligne={2} />);
    expect(bouton('Enregistrer une sortie').disabled).toBe(false);
    expect(description(bouton('Enregistrer une sortie'))).toBeUndefined();
    expect(raisons(MESSAGE_REFUS_EN_ATTENTE)).toHaveLength(2);
  });

  it('lot épuisé ou clôturé : la raison là où un geste existe', () => {
    gesteDeA('refus');
    const { rerender } = render(<FicheLotVue ligne={8} />);
    expect(raisons(MESSAGE_REFUS_EN_ATTENTE)).toHaveLength(2);
    // Clôturé : « Annuler la clôture… » dans le menu, pas de « Saisir un test ».
    rerender(<FicheLotVue ligne={9} />);
    expect(raisons(MESSAGE_REFUS_EN_ATTENTE)).toHaveLength(1);
  });

  it('aucun geste possible : aucune raison', () => {
    const etat = baseStore.getState().etat;
    if (etat.statut !== 'pret') throw new Error('état prêt attendu');
    const fiche = construireFicheLot(etat.vue, etat.base.classeurV2.listes, 9)!;
    vi.mocked(construireFicheLot).mockReturnValue({ ...fiche, autresActions: [] });
    gesteDeA('refus');
    render(<FicheLotVue ligne={9} />);
    expect(raisons(MESSAGE_REFUS_EN_ATTENTE)).toHaveLength(0);
  });

  it('la permission reste la première raison affichée', () => {
    permettre(false, 'Base indisponible.');
    gesteDeA('refus');
    render(<FicheLotVue ligne={6} />);
    expect(description(bouton('Enregistrer le tri'))).toBe('Base indisponible.');
  });

  it('base réordonnée : B prend la ligne de A, sans le panneau ; « Abandonner » rend ses gestes', () => {
    gesteDeA('refus');
    render(<FicheLotVue ligne={3} />);
    expect(screen.getByLabelText<HTMLInputElement>('Masse triée (g)').value).toBe('500');
    act(() => {
      baseStore.getState().remplacer(lots(true, 2));
    });
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.queryByLabelText('Masse triée (g)')).toBeNull();
    expect(bouton('Enregistrer le tri').disabled).toBe(true);
    expect(bouton('Saisir un test').disabled).toBe(true);
    expect(raisons(MESSAGE_REFUS_EN_ATTENTE)).toHaveLength(2);
    act(() => gesteStore.getState().abandonner());
    expect(bouton('Enregistrer le tri').disabled).toBe(false);
    expect(bouton('Saisir un test').disabled).toBe(false);
    expect(raisons(MESSAGE_REFUS_EN_ATTENTE)).toHaveLength(0);
  });

  it('une espèce refusée a le même effet, jusqu’à l’abandon', () => {
    especeStore.setState({ permission: () => ({ permis: true, raison: null }) } as never);
    especeStore.getState().ouvrir(2);
    especeStore.setState({ dernierResultat: { type: 'refus', message: 'Occupée.', ligne: 2 } });
    render(<FicheLotVue ligne={6} />);
    expect(bouton('Enregistrer le tri').disabled).toBe(true);
    act(() => especeStore.getState().abandonner());
    expect(bouton('Enregistrer le tri').disabled).toBe(false);
  });

  it('écriture finie : les gestes redeviennent actifs', () => {
    gesteDeA('ecriture');
    render(<FicheLotVue ligne={6} />);
    expect(bouton('Enregistrer le tri').disabled).toBe(true);
    act(() =>
      gesteStore.setState({
        enregistrementEnCours: false,
        geste: null,
        lotGeste: null,
        dernierResultat: { type: 'succes', message: 'Tri enregistré.', ligne: 3 },
      }),
    );
    expect(bouton('Enregistrer le tri').disabled).toBe(false);
    expect(raisons(MESSAGE_ATTENDRE_ECRITURE)).toHaveLength(0);
  });
});
