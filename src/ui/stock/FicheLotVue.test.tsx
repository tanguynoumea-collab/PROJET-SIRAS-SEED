// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { sortiesStore } from '../../store/sortiesStore';
import { lirePhotoLot } from '../../base/photos';
import { MESSAGE_FORMAT_ANCIEN } from '../../domaine/xlsx/erreurs';
import { lot as lotV1, pret } from './baseDeTest';
import { classeurV2, etatPretV2, lotV2, mouvementV2, testV2 } from './baseDeTestV2';
import { EcranStock } from './EcranStock';
import { FicheLotVue } from './FicheLotVue';

vi.mock('../../base/photos');
const photo = vi.mocked(lirePhotoLot);

beforeEach(() => {
  photo.mockResolvedValue(null);
  baseStore.setState({ db: {} as never });
  permettre(true);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, db: null, baseARelire: false });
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
    expect(texte).toContain('massetriée1470g');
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

  it('À trier : tampon, aucune action, texte et pastille « pas encore trié »', () => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={3} />);
    expect(container.querySelector('.tampon')?.textContent).toBe('À TRIER');
    expect(screen.queryByRole('button', { name: 'Enregistrer une sortie' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Autres actions' })).toBeNull();
    expect(screen.getByText("Ce lot n'est pas encore trié.")).toBeTruthy();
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

  it('Éliminé : tampon, aucun menu', () => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={5} />);
    expect(container.querySelector('.tampon')?.textContent).toBe('ÉLIMINÉ');
    expect(screen.queryByRole('button', { name: 'Autres actions' })).toBeNull();
  });

  it('contrôles repliés sans contrôle, fiche d’origine repliée, aucun geste de phase 7', () => {
    baseStore.setState({ etat: base() });
    const { container } = render(<FicheLotVue ligne={2} />);
    const details = container.querySelectorAll('details');
    expect(details).toHaveLength(2);
    expect((details[0] as HTMLDetailsElement).open).toBe(false);
    expect((details[1] as HTMLDetailsElement).open).toBe(false);
    expect(screen.getByText('Aucun contrôle signalé.')).toBeTruthy();
    for (const interdit of [
      'Saisir un test',
      'Enregistrer le tri',
      'Clôturer le lot',
      'Annuler la clôture',
    ]) {
      expect(screen.queryByText(interdit)).toBeNull();
    }
  });

  it('photo absente : message ; photo présente : image puis repli', async () => {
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
      expect(screen.getByText("Pas de photo pour ce lot (saisi avant l'app)")).toBeTruthy(),
    );
  });

  it('base au format 1 : message de transition', () => {
    baseStore.setState({ etat: pret([lotV1(2)]) });
    render(<FicheLotVue ligne={2} />);
    expect(screen.getByText(MESSAGE_FORMAT_ANCIEN)).toBeTruthy();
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

  it("l'écran Stock affiche la fiche de la ligne ouverte", () => {
    baseStore.setState({ etat: base() });
    useUiStore.getState().ouvrirLot(2);
    render(<EcranStock />);
    expect(screen.getByRole('article')).toBeTruthy();
    expect(location.hash).toBe('#stock/l2');
  });
});
