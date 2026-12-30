// @vitest-environment jsdom
// Tout ce qui se lit sur le tableau de bord s'ouvre dans le Stock avec le même nombre (D-17, D-18).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serieDuJourLocal } from '../../domaine/dates/serie';
import type { AttributsEspece, Attribut } from '../../domaine/modele/typesV2';
import { calculerSynthese, visuelsDe } from '../../domaine/stock/syntheseStock';
import { calculerVue } from '../../domaine/stock/vueLots';
import { baseStore } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import {
  attributsV2,
  classeurV2,
  listesV2,
  lotV2,
  mouvementV2,
  testV2,
} from '../../../tests/fabriques/classeurV2';
import { etatPretV2 } from '../../../tests/fabriques/baseDeTestV2';
import { pluriel } from '../formats';
import { Shell } from '../shell/Shell';
import { EcranStock } from '../stock/EcranStock';

const JOUR = new Date(2026, 11, 4, 9);

/** Numéro de série Excel d'un jour. */
const le = (annee: number, mois: number, jour: number): number =>
  serieDuJourLocal(new Date(annee, mois - 1, jour));

const renseigne = (valeur: number): Attribut<number> => ({ etat: 'renseigne', valeur });
const ident = (ligne: number) => `EXA-${250000 + ligne}`;
const comptage = (ligne: number, lot: number) =>
  testV2(ligne, { identifiant: ident(lot), date: le(2026, 1, 10) });
const germination = (ligne: number, lot: number, date: number | null) =>
  testV2(ligne, {
    identifiant: ident(lot),
    date,
    type: 'germination',
    grainesParGramme: null,
    tauxGermination: 0.8,
  });

const listes = listesV2({
  especes: [
    { code: 'EXA', espece: 'Exemplum montanum' },
    { code: 'FIC', espece: 'Exemplum fictum' },
    { code: 'SIL', espece: 'Silva specimen' },
  ],
});

const attributs: AttributsEspece[] = [
  attributsV2(2, 'Exemplum montanum', {
    code: 'EXA',
    seuilMinimal: renseigne(5000),
    dureeConservation: renseigne(12),
  }),
  attributsV2(3, 'Exemplum fictum', { code: 'FIC', dureeConservation: renseigne(36) }),
  // Sous son seuil sans aucun lot : la ligne ouvre tout de même sa fiche.
  attributsV2(4, 'Silva specimen', { code: 'SIL', seuilMinimal: renseigne(200) }),
];

const montanum = 'Exemplum montanum';
const fictum = 'Exemplum fictum';
const horsListe = 'Herba ignota';

const lots = [
  lotV2(2, { espece: montanum, dateReception: le(2022, 3, 10) }),
  lotV2(3, { espece: montanum, dateReception: le(2024, 5, 2) }),
  lotV2(4, { espece: montanum, dateReception: le(2026, 6, 1) }),
  lotV2(5, { espece: montanum, dateReception: le(2021, 2, 1), masseTrieeG: null }),
  lotV2(6, { espece: fictum, dateReception: null }),
  lotV2(7, { espece: fictum, dateReception: le(2019, 7, 7) }),
  lotV2(8, { espece: horsListe, dateReception: le(2025, 4, 4) }),
  lotV2(9, { espece: horsListe, dateReception: le(2025, 4, 5), masseTrieeG: 10 }),
  lotV2(10, { espece: montanum, dateReception: le(2020, 1, 1), cloture: 'Éliminé' }),
  lotV2(11, { espece: montanum, dateReception: le(2023, 1, 1), masseTrieeG: 10 }),
  lotV2(12, {
    espece: fictum,
    dateReception: le(2026, 2, 2),
    masseBruteG: null,
    masseTrieeG: null,
  }),
];

const mouvements = [
  mouvementV2(2, { identifiant: ident(9) }),
  mouvementV2(3, { identifiant: ident(11) }),
];

const tests = [
  comptage(2, 2),
  germination(3, 2, le(2023, 1, 10)),
  comptage(4, 3),
  comptage(5, 6),
  germination(6, 6, null),
  comptage(7, 7),
  germination(8, 7, le(2026, 6, 1)),
];

const classeur = classeurV2(lots, mouvements, tests, listes, attributs);
const TOTAL = lots.length;
const synthese = () => calculerSynthese(calculerVue(classeur), attributs, serieDuJourLocal(JOUR));

const compte = (n: number) => `${pluriel(n, 'lot')} sur ${TOTAL}`;
const compteur = () =>
  within(screen.getByRole('region', { name: 'Recherche dans le stock' })).getByRole('status')
    .textContent;
const lignes = () => Array.from(document.querySelectorAll('.liste-lots li'));
const recherche = () => screen.getByRole<HTMLInputElement>('searchbox');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(JOUR);
  baseStore.setState({ etat: etatPretV2(classeur) });
});

afterEach(() => {
  cleanup();
  baseStore.setState({ etat: { statut: 'chargement' } });
  useUiStore.getState().changerFiltre({});
  useUiStore.getState().aller('reception');
  location.hash = '';
  vi.useRealTimers();
});

describe('chaque visuel ouvre une liste de même longueur', () => {
  it('la base fictive produit toutes les familles de visuels', () => {
    const noms = visuelsDe(synthese())
      .filter((v) => v.visuel.nombre > 0)
      .map((v) => v.nom.split(':')[0]);
    expect(new Set(noms)).toEqual(
      new Set([
        'espece',
        'toutes',
        'hors_liste',
        'seuil',
        'annee',
        'duree_depassee',
        'jamais_compte',
        'jamais_teste',
        'test_ancien',
        'test_sans_date',
      ]),
    );
  });

  it.each(visuelsDe(synthese()))('$nom', ({ visuel }) => {
    useUiStore.getState().filtrerStock(visuel.filtre);
    render(<EcranStock />);
    expect(compteur()).toBe(compte(visuel.nombre));
    expect(lignes()).toHaveLength(visuel.nombre);
  });
});

function ouvrirTableau(): void {
  useUiStore.getState().aller('tableau');
  render(<Shell />);
}

const bouton = (nom: string | RegExp) => screen.getByRole('button', { name: nom });

/** Le nombre attendu est celui qu'on lit sur le visuel. */
const PARCOURS: [string, RegExp, number][] = [
  ['la planche d’une espèce', /^Voir les 4 lots de Exemplum montanum : 3 disponibles/, 4],
  ['une colonne d’année', /^2025 : 1 lot$/, 1],
  ['« Voir les n lots »', /^Voir les 4 lots$/, 4],
  ['jamais comptés', /^2 lots jamais comptés$/, 2],
  ['jamais testés', /^3 lots jamais testés$/, 3],
  ['testés il y a plus de 12 mois', /^1 lot testé il y a plus de 12 mois$/, 1],
  ['test sans date', /^1 lot au test sans date$/, 1],
  ['lots hors liste', /^2 lots dont l’espèce n’est pas dans la liste$/, 2],
];

describe('vers la fiche espèce, et retour', () => {
  afterEach(() => {
    Reflect.deleteProperty(document.documentElement, 'scrollTop');
  });

  it.each([
    ['le nom d’une espèce', /^Ouvrir la fiche de Exemplum montanum$/],
    ['une ligne sous le seuil', /^Ouvrir la fiche de Exemplum montanum : .* pour un seuil/],
  ])('%s : la fiche s’ouvre en tête, Précédent rend le tableau', async (_nom, libelle) => {
    ouvrirTableau();
    // Le lien a été cliqué en bas du tableau.
    Object.defineProperty(document.documentElement, 'scrollTop', {
      configurable: true,
      writable: true,
      value: 900,
    });
    fireEvent.click(bouton(libelle));
    expect(location.hash).toBe('#espece/l2');
    expect(screen.getByRole('heading', { level: 3, name: montanum })).toBeTruthy();
    expect(document.documentElement.scrollTop).toBe(0);

    history.back();
    await waitFor(() => expect(useUiStore.getState().ecran).toBe('tableau'));
    await waitFor(() => expect(document.documentElement.scrollTop).toBe(900));
    fireEvent.click(bouton(/^2 lots jamais comptés$/));
    expect(lignes()).toHaveLength(2);
  });

  it('un visuel vers le Stock : en tête, Précédent rend le tableau à sa hauteur', async () => {
    ouvrirTableau();
    Object.defineProperty(document.documentElement, 'scrollTop', {
      configurable: true,
      writable: true,
      value: 900,
    });
    fireEvent.click(bouton(/^2 lots jamais comptés$/));
    expect(useUiStore.getState().ecran).toBe('stock');
    expect(document.documentElement.scrollTop).toBe(0);

    history.back();
    await waitFor(() => expect(useUiStore.getState().ecran).toBe('tableau'));
    await waitFor(() => expect(document.documentElement.scrollTop).toBe(900));
  });
});

describe('parcours par clic dans le Shell', () => {
  it.each(PARCOURS)('%s', async (_nom, libelle, nombre) => {
    ouvrirTableau();
    fireEvent.click(bouton(libelle));
    expect(useUiStore.getState().ecran).toBe('stock');
    expect(compteur()).toBe(compte(nombre));
    expect(lignes()).toHaveLength(nombre);

    history.back();
    await waitFor(() => expect(useUiStore.getState().ecran).toBe('tableau'));
    expect(screen.getByRole('heading', { level: 2, name: 'Tableau de bord' })).toBeTruthy();
  });

  it('la recherche tapée dans le Stock ne suit pas un clic sur un visuel', async () => {
    ouvrirTableau();
    fireEvent.click(bouton(/^2 lots jamais comptés$/));
    fireEvent.change(recherche(), { target: { value: 'introuvable' } });
    expect(lignes()).toHaveLength(0);

    history.back();
    await waitFor(() => expect(useUiStore.getState().ecran).toBe('tableau'));
    fireEvent.click(bouton(/^3 lots jamais testés$/));
    expect(recherche().value).toBe('');
    expect(lignes()).toHaveLength(3);
  });

  it('lots dépassés : la première ligne du Stock est le premier lot de la carte', () => {
    ouvrirTableau();
    const carte = screen.getByRole('heading', { name: 'Ce qui vieillit' }).closest('section')!;
    const premier = carte.querySelector('.carte-liste li .donnees')!.textContent!;
    fireEvent.click(bouton(/^Voir les 4 lots$/));
    expect(lignes()[0]!.textContent).toContain(premier);
  });

  it('une espèce sous son seuil sans aucun lot ouvre sa fiche', () => {
    ouvrirTableau();
    const carte = screen.getByRole('heading', { name: 'Sous le seuil' }).closest('section')!;
    fireEvent.click(within(carte).getByRole('button', { name: /Silva specimen/ }));
    expect(location.hash).toBe('#espece/l4');
    expect(screen.getByRole('heading', { level: 3, name: 'Silva specimen' })).toBeTruthy();
  });
});

// Douze espèces sans durée et douze suivies sous leur seuil : de quoi déplier chaque liste.
const numeros = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const grandClasseur = classeurV2(
  numeros.map((n, i) => lotV2(i + 2, { espece: `Species ${n}` })),
  [],
  [],
  listesV2({ especes: numeros.map((n) => ({ code: `S${n}`, espece: `Species ${n}` })) }),
  numeros.map((n, i) =>
    attributsV2(i + 2, `Species ${n}`, { code: `S${n}`, seuilMinimal: renseigne(5000) }),
  ),
);

describe('retour au tableau de bord : on retrouve ce qu’on a laissé (D-20)', () => {
  beforeEach(() => {
    baseStore.setState({ etat: etatPretV2(grandClasseur) });
  });
  afterEach(() => {
    Reflect.deleteProperty(document.documentElement, 'scrollTop');
  });

  const carte = (titre: string) =>
    screen.getByRole('heading', { name: titre }).closest('section') as HTMLElement;
  const rangees = (titre: string) => carte(titre).querySelectorAll('li').length;
  const plus = (titre: string) =>
    fireEvent.click(within(carte(titre)).getByRole('button', { name: 'Afficher plus' }));
  const sansDuree = () => bouton(/^Durée de conservation non renseignée pour 12 espèces/);
  const trouver = () =>
    screen.getByRole<HTMLInputElement>('searchbox', { name: 'Trouver une espèce' });

  async function ouvrirFicheEtRevenir(nom: RegExp): Promise<void> {
    fireEvent.click(within(carte('Stock par espèce')).getAllByRole('button', { name: nom })[0]!);
    expect(useUiStore.getState().ecran).toBe('espece');
    history.back();
    await waitFor(() => expect(useUiStore.getState().ecran).toBe('tableau'));
  }

  it('listes dépliées et nombre de lignes, avant que la hauteur soit écrite', async () => {
    ouvrirTableau();
    fireEvent.click(sansDuree());
    plus('Ce qui vieillit');
    plus('Sous le seuil');
    plus('Stock par espèce');

    // Chaque écriture de la hauteur note les lignes déjà dans la page.
    let hauteur = 900;
    const journal: [number, number][] = [];
    Object.defineProperty(document.documentElement, 'scrollTop', {
      configurable: true,
      get: () => hauteur,
      set: (v: number) => {
        hauteur = v;
        journal.push([v, document.querySelectorAll('.tableau-carte li').length]);
      },
    });
    const lignesLaissees = document.querySelectorAll('.tableau-carte li').length;
    await ouvrirFicheEtRevenir(/^Ouvrir la fiche de Species/);

    expect(sansDuree().getAttribute('aria-expanded')).toBe('true');
    expect(rangees('Ce qui vieillit')).toBe(12);
    expect(rangees('Sous le seuil')).toBe(12);
    expect(rangees('Stock par espèce')).toBe(12);
    await waitFor(() => expect(journal.at(-1)).toEqual([900, lignesLaissees]));
  });

  it('la recherche d’espèce et sa liste reviennent ; une nouvelle repart de dix lignes', async () => {
    ouvrirTableau();
    fireEvent.change(trouver(), { target: { value: 'species' } });
    plus('Stock par espèce');
    await ouvrirFicheEtRevenir(/^Ouvrir la fiche de Species/);
    expect(trouver().value).toBe('species');
    expect(rangees('Stock par espèce')).toBe(12);

    fireEvent.change(trouver(), { target: { value: 'specie' } });
    expect(rangees('Stock par espèce')).toBe(10);
    plus('Stock par espèce');
    fireEvent.change(trouver(), { target: { value: '' } });
    expect(rangees('Stock par espèce')).toBe(10);
  });
});

describe('retour au Stock : recherche et lignes montrées (D-20)', () => {
  beforeEach(() => {
    const beaucoup = Array.from({ length: 250 }, (_, i) => lotV2(i + 2));
    baseStore.setState({ etat: etatPretV2(classeurV2(beaucoup)) });
  });
  afterEach(() => {
    Reflect.deleteProperty(document.documentElement, 'scrollTop');
  });

  /** Stock, « site » cherché, 200 lignes, puis l'Aide. */
  function chercherPuisPartir(): void {
    useUiStore.getState().aller('stock');
    render(<Shell />);
    fireEvent.change(recherche(), { target: { value: 'site' } });
    fireEvent.click(bouton('Afficher plus'));
    expect(lignes()).toHaveLength(200);
    act(() => useUiStore.getState().aller('aide'));
  }

  async function revenir(ecran: string, sens: 'back' | 'forward' = 'back'): Promise<void> {
    history[sens]();
    await waitFor(() => expect(useUiStore.getState().ecran).toBe(ecran));
  }

  it('Précédent rend « site » et 200 lignes, avant que la hauteur soit écrite', async () => {
    useUiStore.getState().aller('stock');
    let hauteur = 0;
    const journal: [number, number][] = [];
    Object.defineProperty(document.documentElement, 'scrollTop', {
      configurable: true,
      get: () => hauteur,
      set: (v: number) => {
        hauteur = v;
        journal.push([v, lignes().length]);
      },
    });
    render(<Shell />);
    fireEvent.change(recherche(), { target: { value: 'site' } });
    fireEvent.click(bouton('Afficher plus'));
    hauteur = 700;
    act(() => useUiStore.getState().aller('aide'));

    await revenir('stock');
    expect(recherche().value).toBe('site');
    expect(lignes()).toHaveLength(200);
    await waitFor(() => expect(journal.at(-1)).toEqual([700, 200]));
  });

  it('après une arrivée par un visuel, Précédent puis Suivant ne ressuscitent rien', async () => {
    chercherPuisPartir();
    act(() => useUiStore.getState().filtrerStock({ enStock: true }));
    expect(recherche().value).toBe('');
    expect(lignes()).toHaveLength(100);

    await revenir('aide');
    await revenir('stock');
    expect(recherche().value).toBe('');
    expect(lignes()).toHaveLength(100);
    await revenir('aide', 'forward');
    await revenir('stock', 'forward');
    expect(recherche().value).toBe('');
    expect(lignes()).toHaveLength(100);
  });
});
