// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  enregistrerEspece,
  MESSAGE_ESPECE_DEPLACEE,
  type IssueEspece,
} from '../../base/enregistrerEspece';
import type { BaseChargee, Depot } from '../../base/types';
import type { AttributsEspece } from '../../domaine/modele/typesV2';
import { MESSAGE_VALEUR_CHANGEE } from '../../domaine/xlsx/modifierEspece';
import type { Plateforme } from '../../plateforme/types';
import { baseStore } from '../../store/baseStore';
import { especeStore, MESSAGE_NON_RETROUVEE, MESSAGE_RETROUVEE } from '../../store/especeStore';
import { gesteStore } from '../../store/gesteStore';
import {
  MESSAGE_ATTENDRE_ECRITURE,
  MESSAGE_BASE_A_RELIRE,
  MESSAGE_REFUS_EN_ATTENTE,
} from '../../store/messages';
import { useUiStore } from '../../store/uiStore';
import { classeurV2, etatPretV2, listesV2, lotV2 } from '../../../tests/fabriques/baseDeTestV2';
import { attributsV2 } from '../../../tests/fabriques/classeurV2';
import { EcranEspece } from './EcranEspece';

vi.mock('../../base/enregistrerEspece', async (original) => ({
  ...(await original<typeof import('../../base/enregistrerEspece')>()),
  enregistrerEspece: vi.fn(),
}));

const capacite = (nom: string, statut = 'disponible') => ({ nom, statut });
const plateforme = (assets = 'disponible') =>
  ({
    capacites: {
      sample: capacite('sample'),
      assets: capacite('assets', assets),
      db: capacite('db'),
      downloads: capacite('downloads'),
    },
    limitesSample: null,
  }) as unknown as Plateforme;

// Espèces inventées, chacune avec un lot en stock.
const ALPHA = 'Exemplum montanum';
const BETA = 'Alia fictiva';
const alpha = (extra: Partial<AttributsEspece> = {}) =>
  attributsV2(2, ALPHA, { code: 'EXA', ...extra });
const beta = (extra: Partial<AttributsEspece> = {}) =>
  attributsV2(3, BETA, { code: 'ALF', ...extra });
const seuil = (valeur: number): Partial<AttributsEspece> => ({
  seuilMinimal: { etat: 'renseigne', valeur },
});

/** Une base prête portant ces espèces. */
function etat(especes: AttributsEspece[], seq = 1) {
  const lots = [lotV2(2, { espece: ALPHA }), lotV2(3, { espece: BETA })];
  const e = etatPretV2(classeurV2(lots, [], [], listesV2(), especes));
  if (e.statut !== 'pret') throw new Error('état prêt attendu');
  return { ...e, base: { ...e.base, seq, seqPointeur: seq } as BaseChargee };
}
const relire = (especes: AttributsEspece[]) =>
  act(() => {
    baseStore.getState().remplacer(etat(especes, 2).base);
  });

const succes = (especes: AttributsEspece[], retrouveeApresCoupure = false): IssueEspece => ({
  type: 'enregistree',
  base: etat(especes, 2).base,
  ligne: 2,
  retrouveeApresCoupure,
  message: 'Attributs enregistrés',
});

beforeEach(() => {
  baseStore.setState({ depot: {} as Depot, ecritureEnCours: null, baseARelire: false });
  especeStore.getState().demarrer({ plateforme: plateforme() });
});
afterEach(() => {
  cleanup();
  especeStore.setState(especeStore.getInitialState(), true);
  gesteStore.setState(gesteStore.getInitialState(), true);
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, ecritureEnCours: null });
  useUiStore.getState().aller('reception');
  vi.mocked(enregistrerEspece).mockReset();
});

function ouvrirFiche(especes: AttributsEspece[] = [alpha(), beta()]) {
  baseStore.setState({ etat: etat(especes) });
  useUiStore.getState().ouvrirEspece(2);
  return render(<EcranEspece />);
}

const boutonModifier = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Modifier les attributs' });
const champ = (nom: string) => screen.getByLabelText<HTMLInputElement>(nom);
const panneau = () => screen.queryByRole('form', { name: 'Modifier les attributs' });
const titres = () => screen.getAllByRole('heading').map((h) => h.textContent);

function ouvrirEtSaisir(valeur = '600') {
  fireEvent.click(boutonModifier());
  fireEvent.change(champ('Seuil minimal (g)'), { target: { value: valeur } });
}
const enregistrer = () =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les attributs' }));
  });

describe('EcranEspece : modification', () => {
  it('le panneau remplace la liste ; stock et lots restent', () => {
    const { container } = ouvrirFiche();
    fireEvent.click(boutonModifier());
    expect(panneau()).toBeTruthy();
    expect(container.querySelector('.espece-attributs')).toBeNull();
    expect(titres()).toEqual([ALPHA, 'Modifier les attributs', 'Stock', 'Lots en stock']);
  });

  it('lecture seule : bouton désactivé, raison reliée', () => {
    especeStore.getState().demarrer({ plateforme: plateforme('absente') });
    ouvrirFiche();
    expect(boutonModifier().disabled).toBe(true);
    const id = boutonModifier().getAttribute('aria-describedby')!;
    expect(document.getElementById(id)?.textContent).toBeTruthy();
  });

  it('annuler : la liste revient, le focus aussi', () => {
    const { container } = ouvrirFiche();
    ouvrirEtSaisir();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(panneau()).toBeNull();
    expect(container.querySelector('.espece-attributs')).toBeTruthy();
    expect(document.activeElement).toBe(boutonModifier());
  });

  it('succès : valeurs relues, message qui reçoit le focus, puis l’espèce suivante', async () => {
    vi.mocked(enregistrerEspece).mockResolvedValue(succes([alpha(seuil(600)), beta()]));
    ouvrirFiche();
    expect(screen.queryByRole('button', { name: 'Espèce suivante à renseigner' })).toBeNull();
    expect(screen.queryByText('Toutes les espèces en stock ont une fiche')).toBeNull();
    ouvrirEtSaisir();
    await enregistrer();
    expect(panneau()).toBeNull();
    expect(screen.getByText('600 g')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Attributs enregistrés');
    expect(document.activeElement).toBe(screen.getByRole('status'));
    fireEvent.click(screen.getByRole('button', { name: 'Espèce suivante à renseigner' }));
    expect(location.hash).toBe('#espece/l3');
    expect(screen.getByRole('heading', { level: 3, name: BETA })).toBeTruthy();
    expect(panneau()).toBeTruthy();
    expect(document.activeElement).toBe(champ('Seuil minimal (g)'));
    expect(especeStore.getState().edition?.ligne).toBe(3);
  });

  it('aucune espèce suivante à renseigner : le dit', async () => {
    vi.mocked(enregistrerEspece).mockResolvedValue(succes([alpha(seuil(600)), beta(seuil(10))]));
    ouvrirFiche([alpha(), beta(seuil(10))]);
    ouvrirEtSaisir();
    await enregistrer();
    expect(screen.getByText('Toutes les espèces en stock ont une fiche')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Espèce suivante à renseigner' })).toBeNull();
  });

  it('succès retrouvé après un accusé perdu', async () => {
    vi.mocked(enregistrerEspece).mockResolvedValue(succes([alpha(seuil(600)), beta()], true));
    ouvrirFiche();
    ouvrirEtSaisir();
    await enregistrer();
    expect(panneau()).toBeNull();
    expect(screen.getByRole('status').textContent).toBe(
      'Attributs enregistrés (retrouvé après une coupure)',
    );
    expect(screen.getByText('600 g')).toBeTruthy();
  });

  it('valeur changée ailleurs : message, saisie gardée, « Avant » relu', async () => {
    vi.mocked(enregistrerEspece).mockResolvedValue({
      type: 'refusee',
      code: 'valeur_changee',
      message: MESSAGE_VALEUR_CHANGEE,
      baseRelue: etat([alpha(seuil(550)), beta()], 2).base,
    });
    ouvrirFiche([alpha(seuil(500)), beta()]);
    ouvrirEtSaisir();
    await enregistrer();
    expect(screen.getByRole('alert').textContent).toBe(
      "Cette valeur a changé depuis l'ouverture : vérifiez-la, puis enregistrez de nouveau",
    );
    expect(panneau()).toBeTruthy();
    expect(champ('Seuil minimal (g)').value).toBe('600');
    expect(screen.getByText('Avant : 550 g')).toBeTruthy();
  });

  it('quitter la fiche et y revenir : la saisie est là ; autre espèce : panneau fermé', () => {
    const { unmount } = ouvrirFiche();
    ouvrirEtSaisir();
    unmount();
    render(<EcranEspece />);
    expect(champ('Seuil minimal (g)').value).toBe('600');
    act(() => useUiStore.getState().ouvrirEspece(3));
    expect(panneau()).toBeNull();
    expect(especeStore.getState().edition).toBeNull();
    expect(boutonModifier()).toBeTruthy();
  });

  it.each([
    ['nom', attributsV2(2, 'Nova ficta', { code: 'EXA' })],
    ['code', attributsV2(2, ALPHA, { code: 'AUTRE' })],
  ])('la même ligne change de %s : panneau fermé', (_, autre) => {
    ouvrirFiche();
    ouvrirEtSaisir();
    relire([autre, beta()]);
    expect(panneau()).toBeNull();
    expect(especeStore.getState().edition).toBeNull();
    expect(especeStore.getState().saisie).toBeNull();
  });

  it('espèce renommée pendant l’enregistrement : la saisie refusée attend, rien ici sous l’autre nom', async () => {
    const autre = attributsV2(2, 'Nova ficta', { code: 'NOV' });
    vi.mocked(enregistrerEspece).mockResolvedValue({
      type: 'refusee',
      code: 'ligne_introuvable',
      message: MESSAGE_ESPECE_DEPLACEE,
      baseRelue: etat([autre, beta()], 2).base,
    });
    ouvrirFiche();
    ouvrirEtSaisir();
    await enregistrer();
    expect(screen.getByRole('heading', { level: 3, name: 'Nova ficta' })).toBeTruthy();
    expect(panneau()).toBeNull();
    // Le bandeau du Shell le dit, avec le nom de l'espèce refusée (BandeauRefus.test.tsx).
    expect(screen.queryByRole('alert')).toBeNull();
    expect(especeStore.getState().edition?.origine.espece).toBe(ALPHA);
    expect(especeStore.getState().saisie?.seuilMinimal.texte).toBe('600');
  });
});

describe('EcranEspece : refus reçu pendant qu’une autre fiche est ouverte (10.1 D-03)', () => {
  async function refuserAilleurs(baseRelue?: BaseChargee) {
    let finir!: (issue: IssueEspece) => void;
    vi.mocked(enregistrerEspece).mockReturnValue(
      new Promise<IssueEspece>((resoudre) => (finir = resoudre)),
    );
    ouvrirFiche();
    ouvrirEtSaisir();
    await enregistrer();
    act(() => useUiStore.getState().ouvrirEspece(3));
    await act(async () => {
      finir({
        type: 'refusee',
        code: 'base_modifiee',
        message: MESSAGE_VALEUR_CHANGEE,
        ...(baseRelue === undefined ? {} : { baseRelue }),
      });
    });
  }

  it.each([
    ['sans base relue', undefined],
    ['avec une base relue', () => etat([alpha(seuil(550)), beta()], 2).base],
  ])('%s : saisie et refus gardés, fiche affichée sans panneau', async (_, relue) => {
    await refuserAilleurs(relue?.());
    const s = especeStore.getState();
    expect(s.edition?.ligne).toBe(2);
    expect(s.edition?.origine.espece).toBe(ALPHA);
    expect(s.saisie?.seuilMinimal.texte).toBe('600');
    expect(s.enregistrementEnCours).toBe(false);
    expect(s.dernierResultat).toMatchObject({ type: 'refus', ligne: 2 });
    expect(screen.getByRole('heading', { level: 3, name: BETA })).toBeTruthy();
    expect(panneau()).toBeNull();

    act(() => useUiStore.getState().ouvrirEspece(2));
    expect(champ('Seuil minimal (g)').value).toBe('600');
  });

  it('refus affiché puis autre fiche : saisie gardée ; après abandonner, plus rien', async () => {
    vi.mocked(enregistrerEspece).mockResolvedValue({
      type: 'refusee',
      code: 'verrou_occupe',
      message: 'Un autre onglet enregistre : réessayez dans un instant.',
    });
    ouvrirFiche();
    ouvrirEtSaisir();
    await enregistrer();
    act(() => useUiStore.getState().ouvrirEspece(3));
    expect(especeStore.getState().saisie?.seuilMinimal.texte).toBe('600');
    act(() => especeStore.getState().abandonner());
    act(() => useUiStore.getState().ouvrirEspece(2));
    expect(panneau()).toBeNull();

    ouvrirEtSaisir('700');
    act(() => useUiStore.getState().ouvrirEspece(3));
    expect(especeStore.getState().edition).toBeNull();
    expect(especeStore.getState().dernierResultat).toBeNull();
  });
});

/** Écriture de l'espèce ouverte, résolue à la main. */
async function ecrire(): Promise<(issue: IssueEspece) => Promise<void>> {
  let finir!: (issue: IssueEspece) => void;
  vi.mocked(enregistrerEspece).mockReturnValue(
    new Promise<IssueEspece>((resoudre) => (finir = resoudre)),
  );
  ouvrirEtSaisir();
  await enregistrer();
  return (issue) => act(async () => finir(issue));
}
/** La raison reliée au bouton, ou null s'il est actif. */
function raisonDe(bouton: HTMLButtonElement): string | null {
  const id = bouton.getAttribute('aria-describedby');
  if (!bouton.disabled) return id;
  return document.getElementById(id ?? '')?.textContent ?? 'sans raison';
}
const versEspece = (ligne: number) => act(() => useUiStore.getState().ouvrirEspece(ligne));

describe('EcranEspece : « Modifier les attributs » pendant une attente (10.1 D-04)', () => {
  it('écriture de A, puis son refus : désactivé sur B avec sa raison ; abandonner le rend', async () => {
    ouvrirFiche();
    const finir = await ecrire();
    versEspece(3);
    expect(raisonDe(boutonModifier())).toBe(MESSAGE_ATTENDRE_ECRITURE);
    await finir({ type: 'refusee', code: 'verrou_occupe', message: 'Refus test.' });
    expect(raisonDe(boutonModifier())).toBe(MESSAGE_REFUS_EN_ATTENTE);
    act(() => especeStore.getState().abandonner());
    expect(raisonDe(boutonModifier())).toBeNull();
  });

  it('succès de A : actif sur B', async () => {
    ouvrirFiche();
    const finir = await ecrire();
    versEspece(3);
    await finir(succes([alpha(seuil(600)), beta()]));
    expect(raisonDe(boutonModifier())).toBeNull();
  });

  it.each(['geste', 'sortie'] as const)('écriture « %s » en cours : désactivé', (detenteur) => {
    ouvrirFiche();
    act(() => baseStore.setState({ ecritureEnCours: detenteur }));
    expect(raisonDe(boutonModifier())).toBe(MESSAGE_ATTENDRE_ECRITURE);
  });

  it('lecture seule et attente : une seule raison, la permission', () => {
    especeStore.getState().demarrer({ plateforme: plateforme('absente') });
    ouvrirFiche();
    act(() => baseStore.setState({ ecritureEnCours: 'geste' }));
    expect(raisonDe(boutonModifier())).toBeTruthy();
    expect(screen.queryByText(MESSAGE_ATTENDRE_ECRITURE)).toBeNull();
  });

  it('« Espèce suivante à renseigner » : désactivé quand un geste refusé attend', async () => {
    ouvrirFiche();
    const finir = await ecrire();
    await finir(succes([alpha(seuil(600)), beta()]));
    const suivante = () =>
      screen.getByRole<HTMLButtonElement>('button', { name: 'Espèce suivante à renseigner' });
    expect(raisonDe(suivante())).toBeNull();
    act(() => {
      gesteStore.getState().ouvrir('test', 3);
      gesteStore.setState({ dernierResultat: { type: 'refus', message: 'Refus.', ligne: 3 } });
    });
    expect(raisonDe(suivante())).toBe(MESSAGE_REFUS_EN_ATTENTE);
    fireEvent.click(suivante());
    expect(location.hash).toBe('#espece/l2');
  });
});

describe('EcranEspece : relire après une issue incertaine (10.1 D-07, D-08)', () => {
  const charger = vi.fn<() => Promise<BaseChargee>>();
  const relirePanneau = () =>
    act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Relire la base' }));
    });

  async function douter() {
    baseStore.setState({ depot: { charger } as unknown as Depot });
    ouvrirFiche();
    const finir = await ecrire();
    await finir({ type: 'incertaine', message: 'Coupure.' });
  }

  it('écriture faite : panneau fermé, message de succès qui reçoit le focus', async () => {
    await douter();
    charger.mockResolvedValue(etat([alpha(seuil(600)), beta()], 2).base);
    await relirePanneau();
    expect(panneau()).toBeNull();
    expect(screen.getByRole('status').textContent).toBe(MESSAGE_RETROUVEE);
    expect(document.activeElement).toBe(screen.getByRole('status'));
  });

  it('écriture non faite : panneau ouvert, saisie gardée, champs rendus, focus au message', async () => {
    await douter();
    charger.mockResolvedValue(etat([alpha(), beta()], 2).base);
    await relirePanneau();
    expect(champ('Seuil minimal (g)').value).toBe('600');
    expect(champ('Seuil minimal (g)').disabled).toBe(false);
    expect(screen.getByRole('alert').textContent).toBe(MESSAGE_NON_RETROUVEE);
    expect(document.activeElement).toBe(screen.getByRole('alert'));
  });

  /** Tout ce qui permettrait de saisir est désactivé ; restent « Annuler » et « Relire la base ». */
  function rienNeSeSaisit() {
    const actifs = [...panneau()!.querySelectorAll<HTMLInputElement>('input, select, button')]
      .filter((e) => !e.disabled)
      .map((e) => e.textContent);
    expect(actifs.sort()).toEqual(['Annuler', 'Relire la base']);
  }

  // Le cas étroit de 10.1-01 : si l'on pouvait saisir ici, la relecture fermerait le panneau et la
  // nouvelle saisie serait perdue.
  it.each([
    ['la même espèce', 2],
    ['une autre espèce', 3],
  ])('« Annuler » puis réouverture (%s) : rien ne se saisit avant la relecture', async (_, l) => {
    const remplie = { milieu: { etat: 'renseigne', valeur: 'Milieu test' } } as const;
    baseStore.setState({ depot: { charger } as unknown as Depot });
    const { unmount } = ouvrirFiche([alpha(remplie), beta(remplie)]);
    const finir = await ecrire();
    await finir({ type: 'incertaine', message: 'Coupure.' });
    rienNeSeSaisit();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    versEspece(l);
    fireEvent.click(boutonModifier());
    expect(champ('Seuil minimal (g)').value).toBe('');
    rienNeSeSaisit();
    // Encore après un changement d'écran, et après une relecture en échec.
    unmount();
    render(<EcranEspece />);
    charger.mockRejectedValue(new Error('réseau'));
    await relirePanneau();
    rienNeSeSaisit();

    charger.mockResolvedValue(etat([alpha({ ...remplie, ...seuil(600) }), beta(remplie)], 2).base);
    await relirePanneau();
    if (l === 2) {
      expect(panneau()).toBeNull();
      expect(screen.getByRole('status').textContent).toBe(MESSAGE_RETROUVEE);
      expect(screen.getByText('600 g')).toBeTruthy();
    } else {
      // Seule la saisie de A se ferme : celle de B s'ouvre à la frappe.
      expect(champ('Seuil minimal (g)').disabled).toBe(false);
    }
  });

  it('« Modifier » dit de relire sur la fiche de B', async () => {
    await douter();
    versEspece(3);
    expect(raisonDe(boutonModifier())).toBe(MESSAGE_BASE_A_RELIRE);
  });

  it('espèce déplacée : rien sur la fiche de celle qui a pris sa ligne', async () => {
    await douter();
    const deplacees = [
      attributsV2(2, BETA, { code: 'ALF' }),
      attributsV2(3, ALPHA, { code: 'EXA' }),
    ];
    charger.mockResolvedValue(etat(deplacees, 2).base);
    await relirePanneau();
    expect(especeStore.getState().sorts).toMatchObject([{ issue: 'a_verifier', espece: ALPHA }]);
    expect(screen.getByRole('heading', { level: 3, name: BETA })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
