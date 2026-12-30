// @vitest-environment jsdom
// Hauteur de page entre les écrans (D-18, D-19, D-21). jsdom ne met rien en page : ces tests
// prouvent ce qui est écrit, à quel moment, et ce qui ne l'est pas, jamais une hauteur réelle.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saisieInitiale } from '../../domaine/especes/saisieEspece';
import { baseStore } from '../../store/baseStore';
import { especeStore } from '../../store/especeStore';
import { useUiStore } from '../../store/uiStore';
import { etatPretV2 } from '../../../tests/fabriques/baseDeTestV2';
import { attributsV2, classeurV2, listesV2, lotV2 } from '../../../tests/fabriques/classeurV2';
import { Shell } from '../shell/Shell';

// Espèces et quantités inventées.
const ESPECE = 'Exemplum montanum';
const AUTRE = 'Exemplum fictum';
const attributs = [
  attributsV2(2, ESPECE, { code: 'EXA', seuilMinimal: { etat: 'renseigne', valeur: 5000 } }),
  attributsV2(3, AUTRE, { code: 'FIC' }),
];
const classeur = classeurV2(
  [lotV2(2, { espece: ESPECE }), lotV2(3, { espece: ESPECE }), lotV2(4, { espece: AUTRE })],
  [],
  [],
  listesV2(),
  attributs,
);
const pret = () => etatPretV2(classeur);
const permissionDorigine = especeStore.getState().permission;

/** La hauteur de page, et le journal de ce que l'app y écrit. */
let hauteur = 0;
let journal: (number | string)[] = [];

/** Défilement fait par l'utilisatrice : n'entre pas dans le journal. */
const defiler = (a: number): void => {
  hauteur = a;
};

const tic = () => new Promise((fin) => setTimeout(fin, 0));

beforeEach(async () => {
  await tic();
  hauteur = 0;
  journal = [];
  Object.defineProperty(document.documentElement, 'scrollTop', {
    configurable: true,
    get: () => hauteur,
    set: (v: number) => {
      hauteur = v;
      journal.push(v);
    },
  });
  baseStore.setState({ etat: pret() });
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document.documentElement, 'scrollTop');
  Reflect.deleteProperty(history, 'scrollRestoration');
  especeStore.setState({
    edition: null,
    saisie: null,
    dernierResultat: null,
    permission: permissionDorigine,
  });
  baseStore.setState({ etat: { statut: 'chargement' } });
  useUiStore.getState().changerFiltre({});
  useUiStore.getState().aller('reception');
  await tic();
});

const ui = () => useUiStore.getState();

/** L'application ouverte sur le tableau de bord. */
function ouvrir(): ReturnType<typeof render> {
  ui().aller('tableau');
  return render(<Shell />);
}

const titre = (nom: string) => screen.queryByRole('heading', { level: 2, name: nom });

/** Précédent ou Suivant : attend que l'écran visé soit affiché. */
async function historique(sens: 'back' | 'forward', nom: string): Promise<void> {
  journal = [];
  history[sens]();
  await waitFor(() => expect(titre(nom)).toBeTruthy());
}

function agir(action: () => void): void {
  journal = [];
  act(action);
}

describe('une nouvelle page en tête, Précédent et Suivant à la hauteur laissée', () => {
  it('tableau, Stock, Précédent, Suivant', async () => {
    ouvrir();
    defiler(900);
    agir(() => ui().filtrerStock({ espece: ESPECE }));
    expect(journal).toEqual([0]);

    defiler(300);
    await historique('back', 'Tableau de bord');
    await waitFor(() => expect(journal).toEqual([900]));

    await historique('forward', 'Stock');
    await waitFor(() => expect(journal).toEqual([300]));
  });

  it('adresse posée avant le montage : l’entrée d’ouverture est marquée au montage', async () => {
    ui().aller('tableau');
    history.replaceState({ autre: 1 }, '');
    render(<Shell />);
    expect(history.state).toMatchObject({ autre: 1, sirasEntree: expect.any(String) });
    expect(history.scrollRestoration).toBe('manual');

    defiler(900);
    agir(() => ui().aller('aide'));
    await historique('back', 'Tableau de bord');
    await waitFor(() => expect(journal).toEqual([900]));
  });

  it('lien « #reglages », par hashchange seul', async () => {
    ouvrir();
    defiler(900);
    journal = [];
    fireEvent.click(document.querySelector('a[href="#reglages"]')!);
    await waitFor(() => expect(journal).toEqual([0]));
    expect(ui().ecran).toBe('reglages');

    await historique('back', 'Tableau de bord');
    await waitFor(() => expect(journal).toEqual([900]));
  });

  it('Précédent pendant que la base charge : la hauteur est posée quand elle arrive', async () => {
    ouvrir();
    defiler(900);
    agir(() => ui().filtrerStock({}));
    agir(() => baseStore.setState({ etat: { statut: 'chargement' } }));
    await historique('back', 'Tableau de bord');
    await tic();
    expect(journal).toEqual([]);

    agir(() => baseStore.setState({ etat: pret() }));
    expect(journal).toEqual([900]);
  });

  it('une cible à 0 n’attend pas la base ; une base qui repasse en chargement ne rejoue rien', () => {
    ouvrir();
    agir(() => baseStore.setState({ etat: { statut: 'chargement' } }));
    expect(journal).toEqual([]);
    defiler(500);
    agir(() => ui().aller('aide'));
    expect(journal).toEqual([0]);

    agir(() => baseStore.setState({ etat: pret() }));
    expect(journal).toEqual([]);
  });

  it('base remise en chargement puis prête sans changer d’adresse : aucune écriture', () => {
    ouvrir();
    defiler(900);
    agir(() => ui().aller('aide'));
    agir(() => {
      baseStore.setState({ etat: { statut: 'chargement' } });
    });
    agir(() => baseStore.setState({ etat: pret() }));
    expect(journal).toEqual([]);
  });

  it('filtrer, remplacer la base : aucune écriture', () => {
    ouvrir();
    agir(() => ui().aller('stock'));
    defiler(400);
    agir(() => ui().changerFiltre({ espece: ESPECE }));
    agir(() => baseStore.setState({ etat: pret() }));
    expect(journal).toEqual([]);
    expect(hauteur).toBe(400);
  });
});

describe('le lot, à côté de la liste ou à sa place (D-19)', () => {
  const elargir = () =>
    vi.stubGlobal('matchMedia', (requete: string) => ({
      matches: requete === '(min-width: 1100px)',
      addEventListener: () => {},
      removeEventListener: () => {},
    }));

  it('1100 px et plus : ouvrir, changer, fermer, Précédent ne bougent rien', async () => {
    elargir();
    ouvrir();
    agir(() => ui().aller('stock'));
    defiler(700);
    journal = [];
    act(() => ui().ouvrirLot(2));
    act(() => ui().ouvrirLot(3));
    act(() => ui().fermerLot());
    expect(journal).toEqual([]);

    history.back();
    await waitFor(() => expect(ui().ligneLot).toBe(3));
    await tic();
    history.back();
    await waitFor(() => expect(ui().ligneLot).toBe(2));
    await tic();
    expect(journal).toEqual([]);
    expect(hauteur).toBe(700);
  });

  it('moins de 1100 px : la fiche en tête, « Retour à la liste » rend la hauteur', () => {
    ouvrir();
    agir(() => ui().aller('stock'));
    defiler(700);
    agir(() => ui().ouvrirLot(2));
    expect(journal).toEqual([0]);

    defiler(150);
    journal = [];
    fireEvent.click(screen.getByRole('button', { name: 'Retour à la liste' }));
    expect(journal).toEqual([700]);
  });

  it('1100 px et plus : une nouvelle arrivée dans le Stock, depuis le Stock, mène en tête', () => {
    elargir();
    ouvrir();
    agir(() => ui().aller('stock'));
    defiler(700);
    agir(() => ui().filtrerStock({ espece: ESPECE }));
    expect(journal).toEqual([0]);
  });

  // L'interface ne produit pas ce cas aujourd'hui : une arrivée mène toujours à la liste, jamais à un
  // lot déjà ouvert. Le compte est donc avancé à la main, pour tenir la règle si cela change.
  it('la hauteur d’une liste d’avant la dernière arrivée n’est pas rendue', () => {
    ouvrir();
    agir(() => ui().aller('stock'));
    defiler(700);
    agir(() => ui().ouvrirLot(2));
    agir(() => useUiStore.setState({ arrivee: ui().arrivee + 1 }));
    defiler(150);
    agir(() => ui().fermerLot());
    expect(journal).toEqual([0]);
  });

  it('lot ouvert sans être passé par la liste : « Retour à la liste » mène en tête', () => {
    ouvrir();
    agir(() => ui().ouvrirLot(2));
    defiler(150);
    journal = [];
    fireEvent.click(screen.getByRole('button', { name: 'Retour à la liste' }));
    expect(journal).toEqual([0]);
  });
});

describe('la fiche espèce et le retour au tableau de bord (D-19)', () => {
  const retour = () => screen.getByRole('button', { name: 'Retour au tableau de bord' });

  it('en tête, puis la hauteur du tableau, même après une deuxième espèce', () => {
    ouvrir();
    defiler(900);
    agir(() => ui().ouvrirEspece(2));
    expect(journal).toEqual([0]);

    agir(() => ui().ouvrirEspece(3));
    expect(journal).toEqual([0]);
    defiler(120);
    journal = [];
    fireEvent.click(retour());
    expect(journal).toEqual([900]);
  });

  it('sans être passé par le tableau : 0', () => {
    ui().aller('aide');
    render(<Shell />);
    agir(() => ui().ouvrirEspece(2));
    defiler(120);
    journal = [];
    fireEvent.click(retour());
    expect(journal).toEqual([0]);
  });

  it('ouverte en modification : 0 est écrit avant le focus sur le champ', () => {
    ouvrir();
    defiler(900);
    const focus = HTMLElement.prototype.focus;
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement) {
      journal.push(`focus:${this.tagName}`);
      focus.call(this);
    });
    agir(() => {
      const origine = attributs[0]!;
      // Sans écriture permise, les champs sont désactivés et aucun ne prend le focus.
      especeStore.setState({
        permission: () => ({ permis: true, raison: null }),
        edition: { ligne: origine.ligne, origine },
        saisie: saisieInitiale(origine),
      });
      ui().ouvrirEspece(origine.ligne);
    });
    expect(journal).toEqual([0, 'focus:INPUT']);
  });
});

describe('historique refusé ou d’une autre session (D-21)', () => {
  const refuser = (): never => {
    throw new Error('refusé');
  };

  it('marque inconnue dans history.state : 0', async () => {
    ui().aller('tableau');
    history.replaceState({ sirasEntree: 'autre-session-1' }, '');
    ui().aller('stock');
    render(<Shell />);
    defiler(500);
    await historique('back', 'Tableau de bord');
    await waitFor(() => expect(journal).toEqual([0]));
  });

  it.each([
    ['replaceState qui lève', () => vi.spyOn(history, 'replaceState').mockImplementation(refuser)],
    [
      'lecture de state qui lève',
      () => vi.spyOn(history, 'state', 'get').mockImplementation(refuser),
    ],
    [
      'scrollRestoration qui lève',
      () => {
        Object.defineProperty(history, 'scrollRestoration', {
          configurable: true,
          get: refuser,
          set: refuser,
        });
        // Sans restauration réglable, le reste marche : voir les attentes propres à ce cas.
      },
    ],
  ])('%s : la navigation marche, sans erreur', async (cas, casser) => {
    const erreurs = vi.spyOn(console, 'error');
    casser();
    const { unmount } = ouvrir();
    defiler(900);
    agir(() => ui().aller('aide'));
    expect(journal).toEqual([0]);
    expect(titre('Aide')).toBeTruthy();

    defiler(300);
    await historique('back', 'Tableau de bord');
    // Sans marque, tout devient « nouvelle entrée » : en tête.
    const attendu = cas === 'scrollRestoration qui lève' ? 900 : 0;
    await waitFor(() => expect(journal).toEqual([attendu]));
    unmount();
    expect(erreurs).not.toHaveBeenCalled();
  });

  it('démontage : plus aucune écriture, scrollRestoration rendu à « auto »', () => {
    const { unmount } = ouvrir();
    unmount();
    expect(history.scrollRestoration).toBe('auto');
    journal = [];
    ui().aller('aide');
    ui().ouvrirLot(2);
    expect(journal).toEqual([]);
  });
});
