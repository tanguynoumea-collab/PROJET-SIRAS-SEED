// @vitest-environment jsdom
// Le refus hors de sa fiche, dans le Shell entier : vrais stores, vrai exécuteur, seules les deux
// écritures sont remplacées par des promesses résolues à la main (10.1 D-01, D-02, D-08).
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enregistrerEspece, type IssueEspece } from '../../base/enregistrerEspece';
import { enregistrerGeste, type IssueGeste } from '../../base/enregistrerGeste';
import type { BaseChargee, Depot } from '../../base/types';
import type { AttributsEspece, LotV2 } from '../../domaine/modele/typesV2';
import type { Plateforme } from '../../plateforme/types';
import { baseStore } from '../../store/baseStore';
import { especeStore, MESSAGE_A_VERIFIER } from '../../store/especeStore';
import { gesteStore, MESSAGE_LOT_DEPLACE } from '../../store/gesteStore';
import { useUiStore, type Ecran } from '../../store/uiStore';
import { classeurV2, etatPretV2, listesV2, lotV2 } from '../../../tests/fabriques/baseDeTestV2';
import { attributsV2 } from '../../../tests/fabriques/classeurV2';
import { Shell } from './Shell';

vi.mock('../../base/enregistrerEspece', async (original) => ({
  ...(await original<typeof import('../../base/enregistrerEspece')>()),
  enregistrerEspece: vi.fn(),
}));
vi.mock('../../base/enregistrerGeste', async (original) => ({
  ...(await original<typeof import('../../base/enregistrerGeste')>()),
  enregistrerGeste: vi.fn(),
}));

const disponible = (nom: string) => ({ nom, statut: 'disponible' });
const plateforme = {
  capacites: {
    sample: disponible('sample'),
    assets: disponible('assets'),
    db: disponible('db'),
    downloads: disponible('downloads'),
  },
  limitesSample: null,
} as unknown as Plateforme;

// Noms inventés.
const ALPHA = 'Exemplum montanum';
const BETA = 'Alia fictiva';
const LOT_A = 'EXA-250012';
const LOT_B = 'ALF-250013';
const VERROU = 'Un autre onglet enregistre : réessayez dans un instant.';
const COUPURE = 'La connexion a été interrompue.';
const REFUS_ESPECE = `La modification de ${ALPHA} n'a pas été enregistrée.`;
const DOUTE_ESPECE = `La modification de ${ALPHA} n'est peut-être pas enregistrée.`;
const REFUS_GESTE = `Le geste sur le lot ${LOT_A} n'a pas été enregistré.`;
const DOUTE_GESTE = `Le geste sur le lot ${LOT_A} n'est peut-être pas enregistré.`;

const alpha = (ligne = 2, seuil?: number): AttributsEspece =>
  attributsV2(ligne, ALPHA, {
    code: 'EXA',
    ...(seuil === undefined ? {} : { seuilMinimal: { etat: 'renseigne', valeur: seuil } }),
  });
const beta = (ligne = 3): AttributsEspece => attributsV2(ligne, BETA, { code: 'ALF' });
const lotA = (ligne = 12): LotV2 =>
  lotV2(ligne, { identifiant: LOT_A, espece: ALPHA, masseTrieeG: null });
const lotB = (ligne = 13): LotV2 => lotV2(ligne, { identifiant: LOT_B, espece: BETA });

function base(seq = 1, especes = [alpha(), beta()], lots = [lotA(), lotB()]): BaseChargee {
  const e = etatPretV2(classeurV2(lots, [], [], listesV2(), especes));
  if (e.statut !== 'pret') throw new Error('état prêt attendu');
  return { ...e.base, seq, seqPointeur: seq };
}

const charger = vi.fn<() => Promise<BaseChargee>>();
let finirEspece: (issue: IssueEspece) => void;
let finirGeste: (issue: IssueGeste) => void;

beforeEach(() => {
  baseStore.setState({
    etat: { statut: 'chargement' },
    depot: { charger } as unknown as Depot,
    ecritureEnCours: null,
    baseARelire: false,
  });
  baseStore.getState().remplacer(base());
  especeStore.getState().demarrer({ plateforme });
  gesteStore.getState().demarrer({ plateforme, horloge: () => new Date(2026, 5, 15) });
  vi.mocked(enregistrerEspece).mockImplementation(
    () => new Promise((resoudre) => (finirEspece = resoudre)),
  );
  vi.mocked(enregistrerGeste).mockImplementation(
    () => new Promise((resoudre) => (finirGeste = resoudre)),
  );
});
afterEach(() => {
  cleanup();
  especeStore.setState(especeStore.getInitialState(), true);
  gesteStore.setState(gesteStore.getInitialState(), true);
  baseStore.setState({
    etat: { statut: 'chargement' },
    depot: null,
    ecritureEnCours: null,
    baseARelire: false,
  });
  useUiStore.getState().aller('reception');
  vi.mocked(enregistrerEspece).mockReset();
  vi.mocked(enregistrerGeste).mockReset();
  charger.mockReset();
});

const ui = () => useUiStore.getState();
const aller = (ecran: Ecran) => act(() => ui().aller(ecran));
const bouton = (nom: string) => screen.queryByRole('button', { name: nom });
const bandeaux = () =>
  [...document.querySelectorAll('.bandeau-base')].filter((b) => /enregistré/.test(b.textContent));
const textes = () => bandeaux().map((b) => b.querySelector('.bandeau-base-texte')?.textContent);
/** Combien de fois ce message se lit à l'écran. */
const lu = (message: string) => document.body.textContent.split(message).length - 1;
const seuil = () => screen.getByLabelText<HTMLInputElement>('Seuil minimal (g)');
const masse = () => screen.getByLabelText<HTMLInputElement>('Masse triée (g)');

/** Espèce A : fiche ouverte, 600 g saisis, écriture en attente. */
async function ecrireEspece() {
  act(() => ui().ouvrirEspece(2));
  fireEvent.click(bouton('Modifier les attributs')!);
  fireEvent.change(seuil(), { target: { value: '600' } });
  await act(async () => {
    fireEvent.click(bouton('Enregistrer les attributs')!);
  });
}
const rendreEspece = (issue: IssueEspece) => act(async () => finirEspece(issue));
const refuserEspece = (message = VERROU) =>
  rendreEspece({ type: 'refusee', code: 'verrou_occupe', message });
const douterEspece = () => rendreEspece({ type: 'incertaine', message: COUPURE });

/** Lot A : tri ouvert, 400 g saisis, écriture en attente. */
async function ecrireGeste() {
  act(() => ui().ouvrirLot(12));
  act(() => {
    gesteStore.getState().ouvrir('tri', 12);
    gesteStore.getState().modifier({ masseTexte: '400' });
  });
  await act(async () => {
    void gesteStore.getState().valider();
  });
}
const rendreGeste = (issue: IssueGeste) => act(async () => finirGeste(issue));
const refuserGeste = () =>
  rendreGeste({ type: 'refusee', code: 'verrou_occupe', message: VERROU } as IssueGeste);

const relire = (b: BaseChargee) =>
  act(async () => {
    charger.mockResolvedValue(b);
    await baseStore.getState().relire();
  });

describe('BandeauRefus : une espèce refusée', () => {
  it('sans refus, rien', () => {
    render(<Shell />);
    expect(document.querySelectorAll('.bandeau-base')).toHaveLength(0);
    expect(document.querySelectorAll('.bandeaux-refus')).toHaveLength(0);
  });

  it('se lit une fois sur chaque écran, avec ses deux boutons', async () => {
    render(<Shell />);
    await ecrireEspece();
    aller('tableau');
    expect(bandeaux()).toHaveLength(0);
    await refuserEspece();
    const verifier = () => {
      expect(textes()).toEqual([`${REFUS_ESPECE} ${VERROU}`]);
      expect(bandeaux()[0]?.getAttribute('role')).toBe('alert');
      expect(lu(VERROU)).toBe(1);
      expect(bouton('Revenir à la fiche')).toBeTruthy();
      expect(bouton('Abandonner la saisie')).toBeTruthy();
    };
    verifier();
    act(() => ui().ouvrirEspece(3));
    verifier();
    for (const ecran of ['stock', 'sorties', 'reglages', 'export', 'aide', 'reception'] as const) {
      aller(ecran);
      verifier();
    }
  });

  it('sur sa fiche : le message une fois, sans bandeau', async () => {
    render(<Shell />);
    await ecrireEspece();
    await refuserEspece();
    expect(bandeaux()).toHaveLength(0);
    expect(lu(VERROU)).toBe(1);
  });

  it('fiche ouverte par une ligne au nom répété : toujours une seule fois', async () => {
    baseStore.getState().remplacer(base(2, [alpha(), beta(), alpha(9)]));
    render(<Shell />);
    await ecrireEspece();
    await refuserEspece();
    act(() => ui().ouvrirEspece(9));
    expect(seuil().value).toBe('600');
    expect(bandeaux()).toHaveLength(0);
    expect(lu(VERROU)).toBe(1);
  });

  it('« Revenir à la fiche » : panneau ouvert, saisie intacte, bandeau parti', async () => {
    render(<Shell />);
    await ecrireEspece();
    aller('tableau');
    await refuserEspece();
    fireEvent.click(bouton('Revenir à la fiche')!);
    expect(location.hash).toBe('#espece/l2');
    expect(seuil().value).toBe('600');
    expect(bandeaux()).toHaveLength(0);
    expect(lu(VERROU)).toBe(1);
  });

  it('« Abandonner la saisie » : tout est fermé, focus sur le titre de l’écran', async () => {
    render(<Shell />);
    await ecrireEspece();
    aller('tableau');
    await refuserEspece();
    fireEvent.click(bouton('Abandonner la saisie')!);
    expect(bandeaux()).toHaveLength(0);
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 2, name: 'Tableau de bord' }),
    );
    act(() => ui().ouvrirEspece(2));
    expect(bouton('Modifier les attributs')).toBeTruthy();
    expect(screen.queryByLabelText('Seuil minimal (g)')).toBeNull();
    expect(lu(VERROU)).toBe(0);
  });

  it.each([
    ['en chargement', { statut: 'chargement' } as const],
    ['en erreur', { statut: 'erreur', code: 'injoignable', message: 'Base injoignable.' } as const],
  ])('à l’adresse de la fiche, base %s : le bandeau s’affiche', async (_, etat) => {
    render(<Shell />);
    await ecrireEspece();
    await refuserEspece();
    act(() => baseStore.setState({ etat }));
    expect(textes()).toEqual([`${REFUS_ESPECE} ${VERROU}`]);
  });

  it('nouvel essai : l’ancien refus disparaît pendant l’écriture, partout', async () => {
    render(<Shell />);
    await ecrireEspece();
    await refuserEspece();
    await act(async () => {
      fireEvent.click(bouton('Enregistrer les attributs')!);
    });
    expect(lu(VERROU)).toBe(0);
    aller('tableau');
    expect(bandeaux()).toHaveLength(0);
    expect(lu(VERROU)).toBe(0);
    await refuserEspece();
    expect(textes()).toEqual([`${REFUS_ESPECE} ${VERROU}`]);
  });
});

describe('BandeauRefus : la ligne de l’espèce refusée porte autre chose', () => {
  it.each([
    ['une autre espèce', [beta(2), alpha(3)]],
    ['un autre code', [{ ...alpha(), code: 'ZZZ' }, beta()]],
    ['plus rien', [beta(3)]],
  ])('%s : le refus reste, nommé, sur sa fiche comme ailleurs', async (_, especes) => {
    render(<Shell />);
    await ecrireEspece();
    await refuserEspece();
    const attendu = `${REFUS_ESPECE} ${MESSAGE_A_VERIFIER}`;
    // D'abord avec la fiche ouverte, puis en y revenant.
    act(() => baseStore.getState().remplacer(base(2, especes)));
    for (const partir of [() => ui().aller('tableau'), () => ui().ouvrirEspece(2)]) {
      expect(textes()).toEqual([attendu]);
      expect(lu(VERROU)).toBe(0);
      expect(especeStore.getState().saisie?.seuilMinimal.texte).toBe('600');
      act(partir);
    }
    expect(textes()).toEqual([attendu]);
    expect(bouton('Revenir à la fiche')).toBeNull();
    fireEvent.click(bouton('Abandonner la saisie')!);
    expect(bandeaux()).toHaveLength(0);
    expect(especeStore.getState().edition).toBeNull();
  });
});

describe('BandeauRefus : une espèce à l’issue incertaine', () => {
  async function douterAilleurs() {
    render(<Shell />);
    await ecrireEspece();
    aller('tableau');
    await douterEspece();
  }

  it('le dit, sans proposer d’abandonner', async () => {
    await douterAilleurs();
    expect(textes()).toEqual([`${DOUTE_ESPECE} ${COUPURE}`]);
    expect(bouton('Revenir à la fiche')).toBeTruthy();
    expect(bouton('Abandonner la saisie')).toBeNull();
  });

  it('relue, pas écrite : une seule phrase le dit, la saisie attend', async () => {
    await douterAilleurs();
    await relire(base(2));
    expect(textes()).toEqual([`${REFUS_ESPECE} Vous pouvez réessayer.`]);
    expect(bandeaux()[0]?.getAttribute('role')).toBe('alert');
    expect(lu("n'a pas été enregistrée")).toBe(1);
    fireEvent.click(bouton('Revenir à la fiche')!);
    expect(seuil().value).toBe('600');
  });

  it('relue, bien écrite : un status nomme l’espèce, « Compris » le ferme', async () => {
    await douterAilleurs();
    await relire(base(2, [alpha(2, 600), beta()]));
    expect(textes()).toEqual([`La modification de ${ALPHA} était bien enregistrée.`]);
    expect(bandeaux()[0]?.getAttribute('role')).toBe('status');
    expect(bouton('Voir la fiche')).toBeNull();
    fireEvent.click(bouton('Compris')!);
    expect(bandeaux()).toHaveLength(0);
  });

  it('« était bien enregistrée » déjà lu sur la fiche ne revient pas dans le bandeau', async () => {
    await douterAilleurs();
    await relire(base(2, [alpha(2, 600), beta()]));
    act(() => ui().ouvrirEspece(2));
    expect(bandeaux()).toHaveLength(0);
    expect(lu('La modification était bien enregistrée.')).toBe(1);
    // Déjà là en arrivant : le message ne prend pas le focus.
    expect(document.activeElement?.textContent).not.toBe('La modification était bien enregistrée.');
    aller('tableau');
    expect(bandeaux()).toHaveLength(0);
  });

  it('même règle quand la relecture part de la fiche elle-même', async () => {
    render(<Shell />);
    await ecrireEspece();
    await douterEspece();
    await relire(base(2, [alpha(2, 600), beta()]));
    expect(lu('La modification était bien enregistrée.')).toBe(1);
    aller('tableau');
    expect(bandeaux()).toHaveLength(0);
  });

  /** Issue incertaine, « Annuler », tableau de bord, puis relecture qui ne retrouve rien. */
  async function annulerPuisRelire() {
    render(<Shell />);
    await ecrireEspece();
    await douterEspece();
    fireEvent.click(bouton('Annuler')!);
    aller('tableau');
    await relire(base(2));
  }

  it('annulée puis relue, pas écrite : le bandeau le dit, rien n’est bloqué', async () => {
    await annulerPuisRelire();
    expect(textes()).toEqual([REFUS_ESPECE]);
    expect(bandeaux()[0]?.getAttribute('role')).toBe('alert');
    expect(bouton('Compris')).toBeTruthy();
    expect(bouton('Abandonner la saisie')).toBeNull();
    act(() => ui().ouvrirEspece(3));
    fireEvent.click(bouton('Modifier les attributs')!);
    expect(seuil().disabled).toBe(false);
    expect(textes()).toEqual([REFUS_ESPECE]);
    fireEvent.click(bouton('Compris')!);
    expect(bandeaux()).toHaveLength(0);
    expect(seuil()).toBeTruthy();
  });

  it('« Voir la fiche » : le message y est une fois, et ne revient pas ensuite', async () => {
    await annulerPuisRelire();
    fireEvent.click(bouton('Voir la fiche')!);
    expect(location.hash).toBe('#espece/l2');
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 2, name: 'Fiche espèce' }),
    );
    expect(bandeaux()).toHaveLength(0);
    expect(lu("n'a pas été enregistrée")).toBe(1);
    expect((bouton('Modifier les attributs') as HTMLButtonElement).disabled).toBe(false);
    aller('tableau');
    expect(bandeaux()).toHaveLength(0);
  });

  it.each([
    ['l’espèce n’est plus à sa place', () => baseStore.getState().remplacer(base(3, [beta(2)]))],
    ['la base n’est pas prête', () => baseStore.setState({ etat: { statut: 'chargement' } })],
  ])('pas de « Voir la fiche » si %s', async (_, changer) => {
    await annulerPuisRelire();
    act(() => {
      changer();
    });
    expect(textes()).toEqual([REFUS_ESPECE]);
    expect(bouton('Voir la fiche')).toBeNull();
  });

  it('« Compris » ne vide que le résultat, focus sur le titre', async () => {
    await douterAilleurs();
    // Une autre espèce est ouverte pendant le doute : sa saisie doit survivre au « Compris ».
    act(() => ui().ouvrirEspece(2));
    fireEvent.click(bouton('Annuler')!);
    act(() => ui().ouvrirEspece(3));
    fireEvent.click(bouton('Modifier les attributs')!);
    await relire(base(2, [alpha(2, 600), beta()]));
    expect(textes()).toEqual([`La modification de ${ALPHA} était bien enregistrée.`]);
    fireEvent.change(seuil(), { target: { value: '75' } });
    fireEvent.click(bouton('Compris')!);
    expect(bandeaux()).toHaveLength(0);
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 2, name: 'Fiche espèce' }),
    );
    expect(seuil().value).toBe('75');
  });

  it('relue, code changé sur place : à vérifier, dans le bandeau même sur sa fiche', async () => {
    await douterAilleurs();
    await relire(base(2, [{ ...alpha(), code: 'ZZZ' }, beta()]));
    act(() => ui().ouvrirEspece(2));
    expect(textes()).toEqual([`${DOUTE_ESPECE} ${MESSAGE_A_VERIFIER}`]);
    expect(bouton('Compris')).toBeTruthy();
    expect(lu("n'a pas été enregistrée")).toBe(0);
  });

  it('relue, espèce déplacée : à vérifier, sur tous les écrans, jamais « pas enregistrée »', async () => {
    await douterAilleurs();
    await relire(base(2, [beta(2), alpha(3)]));
    const attendu = `${DOUTE_ESPECE} ${MESSAGE_A_VERIFIER}`;
    const verifier = () => {
      expect(textes()).toEqual([attendu]);
      expect(bandeaux()[0]?.getAttribute('role')).toBe('alert');
      expect(bouton('Compris')).toBeTruthy();
      expect(lu("n'a pas été enregistrée")).toBe(0);
    };
    verifier();
    act(() => ui().ouvrirEspece(2));
    expect(screen.getByRole('heading', { level: 3, name: BETA })).toBeTruthy();
    verifier();
    expect(bouton('Voir la fiche')).toBeNull();
    // Ouvrir une modification, même celle de l'espèce concernée, ne vaut pas « Compris ».
    for (const ligne of [2, 3]) {
      act(() => ui().ouvrirEspece(ligne));
      fireEvent.click(bouton('Modifier les attributs')!);
      verifier();
    }
    aller('reglages');
    verifier();
    fireEvent.click(bouton('Compris')!);
    expect(bandeaux()).toHaveLength(0);
  });
});

describe('BandeauRefus : un geste de lot', () => {
  it.each([
    ['au tableau de bord', () => ui().aller('tableau')],
    ['sur la fiche d’un autre lot', () => ui().ouvrirLot(13)],
    ['sur l’écran Sorties du même lot', () => ui().ouvrirSortie(12)],
  ])('refus reçu %s : nommé, puis repris avec sa saisie', async (_, partir) => {
    render(<Shell />);
    await ecrireGeste();
    act(partir);
    await refuserGeste();
    expect(textes()).toEqual([`${REFUS_GESTE} ${VERROU}`]);
    fireEvent.click(bouton('Revenir à la fiche')!);
    expect(location.hash).toBe('#stock/l12');
    expect(masse().value).toBe('400');
    expect(bandeaux()).toHaveLength(0);
    expect(lu(VERROU)).toBe(1);
  });

  it('« Abandonner la saisie » ferme le geste', async () => {
    render(<Shell />);
    await ecrireGeste();
    aller('tableau');
    await refuserGeste();
    fireEvent.click(bouton('Abandonner la saisie')!);
    expect(bandeaux()).toHaveLength(0);
    act(() => ui().ouvrirLot(12));
    expect(screen.queryByLabelText('Masse triée (g)')).toBeNull();
    expect(lu(VERROU)).toBe(0);
  });

  it('issue incertaine : le dit au masculin, sans « Abandonner la saisie »', async () => {
    render(<Shell />);
    await ecrireGeste();
    aller('tableau');
    await rendreGeste({ type: 'incertaine', message: COUPURE });
    expect(textes()).toEqual([`${DOUTE_GESTE} ${COUPURE}`]);
    expect(bouton('Abandonner la saisie')).toBeNull();
  });

  it.each([
    ['lot disparu', [lotB()]],
    ['autre lot à sa ligne', [lotB(12), lotA(13)]],
  ])('%s : le bandeau reste même à cette adresse et nomme le lot du geste', async (_, lots) => {
    render(<Shell />);
    await ecrireGeste();
    aller('tableau');
    await refuserGeste();
    act(() => {
      baseStore.getState().remplacer(base(2, undefined, lots));
    });
    act(() => ui().ouvrirLot(12));
    expect(textes()).toEqual([`${REFUS_GESTE} ${MESSAGE_LOT_DEPLACE}`]);
    expect(bouton('Revenir à la fiche')).toBeNull();
    fireEvent.click(bouton('Abandonner la saisie')!);
    expect(bandeaux()).toHaveLength(0);
  });

  it('à l’adresse du lot : rien, sauf si la base n’est pas prête', async () => {
    render(<Shell />);
    await ecrireGeste();
    await refuserGeste();
    expect(bandeaux()).toHaveLength(0);
    expect(lu(VERROU)).toBe(1);
    act(() => baseStore.setState({ etat: { statut: 'chargement' } }));
    expect(textes()).toEqual([`${REFUS_GESTE} ${VERROU}`]);
  });

  it('avec une espèce refusée : deux alertes', async () => {
    render(<Shell />);
    await ecrireEspece();
    await refuserEspece();
    await ecrireGeste();
    await refuserGeste();
    aller('tableau');
    expect(textes()).toEqual([`${REFUS_ESPECE} ${VERROU}`, `${REFUS_GESTE} ${VERROU}`]);
    expect(bandeaux().map((b) => b.getAttribute('role'))).toEqual(['alert', 'alert']);
    // Un seul bloc collant (base.css) : deux blocs se recouvriraient en haut de l'écran.
    expect(document.querySelectorAll('.bandeaux-refus')).toHaveLength(1);
    expect(bandeaux().every((b) => b.parentElement?.className === 'bandeaux-refus')).toBe(true);
  });
});
