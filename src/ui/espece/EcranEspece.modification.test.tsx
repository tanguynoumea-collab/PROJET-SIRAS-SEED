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
import { especeStore } from '../../store/especeStore';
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

  it('espèce renommée pendant l’enregistrement : panneau fermé, le refus reste', async () => {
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
    expect(panneau()).toBeNull();
    expect(especeStore.getState().edition).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe(MESSAGE_ESPECE_DEPLACEE);
    expect(screen.getByRole('heading', { level: 3, name: 'Nova ficta' })).toBeTruthy();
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
