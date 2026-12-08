// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { sortiesStore } from '../../store/sortiesStore';
import { remarqueRectification } from '../../domaine/sorties/rectification';
import { lirePhotoLot } from '../../base/photos';
import type { Sortie } from '../../domaine/modele/types';
import { lot, pret } from './baseDeTest';
import { EcranStock } from './EcranStock';
import { FicheLotVue } from './FicheLotVue';

vi.mock('../../base/photos');
const photo = vi.mocked(lirePhotoLot);

const sortie = (ligne: number, numeroLot: string, poids: number): Sortie =>
  ({
    ligne,
    numeroLot,
    dateSortie: 45000,
    poidsFourniG: poids,
    destination: 'Pépinière',
    remarques: null,
  }) as unknown as Sortie;

beforeEach(() => {
  photo.mockResolvedValue(null);
  baseStore.setState({ db: {} as never });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, db: null });
  useUiStore.getState().aller('stock');
});

const permettre = (permis: boolean, raison: string | null = null): void =>
  sortiesStore.setState({ permission: () => ({ permis, raison }) } as never);

describe('FicheLotVue', () => {
  it('bouton Enregistrer une sortie : ouvre la saisie préremplie', () => {
    permettre(true);
    baseStore.setState({ etat: pret([lot(2)]) });
    render(<FicheLotVue ligne={2} />);
    const bouton = screen.getByRole('button', { name: 'Enregistrer une sortie' });
    expect((bouton as HTMLButtonElement).disabled).toBe(false);
    expect(bouton.className).toContain('btn');
    fireEvent.click(bouton);
    expect(location.hash).toContain('sorties');
  });

  it('permission refusée : bouton désactivé et raison affichée', () => {
    permettre(false, 'Base indisponible.');
    baseStore.setState({ etat: pret([lot(2)]) });
    render(<FicheLotVue ligne={2} />);
    const bouton = screen.getByRole('button', { name: 'Enregistrer une sortie' });
    expect((bouton as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Base indisponible.')).toBeTruthy();
  });

  it('numéro en double : message à la place du bouton', () => {
    permettre(true);
    baseStore.setState({
      etat: pret([lot(2, { numeroLot: '250001' }), lot(3, { numeroLot: '250001' })]),
    });
    render(<FicheLotVue ligne={2} />);
    expect(screen.queryByRole('button', { name: 'Enregistrer une sortie' })).toBeNull();
    expect(
      screen.getByText(
        'Ce numéro est porté par plusieurs lots : la sortie ne peut pas être rattachée.',
      ),
    ).toBeTruthy();
  });

  it('historique : annulable, annulée, rectification', () => {
    permettre(true);
    const rect = {
      ...sortie(3, '250002', -10),
      remarques: remarqueRectification(45000),
    } as Sortie;
    baseStore.setState({
      etat: pret(
        [lot(2, { numeroLot: '250002', masseTrieeG: 100 })],
        [sortie(2, '250002', 10), rect, sortie(4, '250002', 5)],
      ),
    });
    render(<FicheLotVue ligne={2} />);
    expect(screen.getAllByRole('button', { name: 'Annuler cette sortie' })).toHaveLength(1);
    expect(screen.getByText('Annulée')).toBeTruthy();
    expect(screen.getByText('Rectification')).toBeTruthy();
  });

  it('après remplacement de la base : nouvelle ligne et nouveau stock sans recharger', () => {
    permettre(true);
    const l = lot(2, { numeroLot: '250002', masseTrieeG: 100 });
    baseStore.setState({ etat: pret([l], [sortie(2, '250002', 10)]) });
    render(<FicheLotVue ligne={2} />);
    expect(screen.getByText('Sorties (1)')).toBeTruthy();
    act(() => {
      baseStore.setState({
        etat: pret([l], [sortie(2, '250002', 10), sortie(3, '250002', 20)]),
      });
    });
    expect(screen.getByText('Sorties (2)')).toBeTruthy();
    expect(screen.getByText(/70 g/)).toBeTruthy();
  });

  it('stock connu : restant, graines, sorties, qualité', () => {
    const l = lot(2, {
      numeroLot: '253604',
      masseTrieeG: 1200,
      grainesParGramme: 69,
      tauxGermination: 0.85,
      dateComptage: 45000,
    });
    baseStore.setState({ etat: pret([l], [sortie(2, '253604', 72)]) });
    render(<FicheLotVue ligne={2} />);
    expect(screen.getByText('Stock restant')).toBeTruthy();
    expect(screen.getByText(/1\s128 g/)).toBeTruthy();
    expect(screen.getByText(/≈ 77\s832 graines/)).toBeTruthy();
    expect(screen.getByText('Sorties (1)')).toBeTruthy();
    expect(screen.getByText('85 %')).toBeTruthy();
    expect(screen.getByText('25 36 04', { exact: false })).toBeTruthy();
    expect(screen.getByText('Aucun contrôle signalé.')).toBeTruthy();
    expect(screen.queryByText('Disponible dans une prochaine version')).toBeNull();
  });

  it('stock inconnu : motif, jamais alerte', () => {
    baseStore.setState({ etat: pret([lot(2, { masseTrieeG: 0 })]) });
    render(<FicheLotVue ligne={2} />);
    expect(screen.getByText('Stock inconnu')).toBeTruthy();
    expect(screen.getByText(/stock non suivi/)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Aucune sortie enregistrée pour ce lot.')).toBeTruthy();
    expect(screen.getAllByText('Jamais compté').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Non renseigné').length).toBeGreaterThan(0);
  });

  it('stock négatif : à vérifier', () => {
    baseStore.setState({
      etat: pret([lot(2, { numeroLot: '250002', masseTrieeG: 10 })], [sortie(2, '250002', 30)]),
    });
    render(<FicheLotVue ligne={2} />);
    expect(screen.getByText('À vérifier : sorties supérieures à la masse triée.')).toBeTruthy();
  });

  it('numéro en double : bandeau', () => {
    baseStore.setState({
      etat: pret([lot(2, { numeroLot: '250001' }), lot(3, { numeroLot: '250001' })]),
    });
    render(<FicheLotVue ligne={2} />);
    expect(screen.getByText(/Ce numéro est porté par 2 lots/)).toBeTruthy();
  });

  it('photo absente : message', async () => {
    baseStore.setState({ etat: pret([lot(2)]) });
    render(<FicheLotVue ligne={2} />);
    expect(await screen.findByText("Pas de photo pour ce lot (saisi avant l'app)")).toBeTruthy();
  });

  it('photo présente : image /_blob, puis repli si elle ne charge pas', async () => {
    photo.mockResolvedValue({ assetId: 'abc' });
    baseStore.setState({ etat: pret([lot(2)]) });
    render(<FicheLotVue ligne={2} />);
    const img = await screen.findByRole('img');
    expect(img.getAttribute('src')).toBe('/_blob/abc');
    expect(img.getAttribute('alt')).toContain("Fiche d'origine du lot");
    fireEvent.error(img);
    await waitFor(() =>
      expect(screen.getByText("Pas de photo pour ce lot (saisi avant l'app)")).toBeTruthy(),
    );
  });

  it('db indisponible : message sans bloquer la fiche', async () => {
    baseStore.setState({ etat: pret([lot(2)]), db: null });
    render(<FicheLotVue ligne={2} />);
    expect(await screen.findByText(/Photo indisponible/)).toBeTruthy();
    expect(screen.getByText('Stock restant')).toBeTruthy();
  });

  it('ligne inexistante : message et retour', () => {
    baseStore.setState({ etat: pret([lot(2)]) });
    render(<FicheLotVue ligne={999} />);
    expect(screen.getByText("Ce lot n'existe plus dans votre base.")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retour à la liste' }));
    expect(location.hash).toBe('#stock');
  });

  it("l'écran Stock affiche la fiche de la ligne ouverte", () => {
    baseStore.setState({ etat: pret([lot(2)]) });
    useUiStore.getState().ouvrirLot(2);
    render(<EcranStock />);
    expect(screen.getByRole('article')).toBeTruthy();
    expect(location.hash).toBe('#stock/l2');
  });
});

describe('FicheLotVue : lot introuvable (04.5 C3)', () => {
  afterEach(() => {
    baseStore.setState({ baseARelire: false });
  });

  const DOUTEUX = "Ce lot n'apparaît pas dans la base affichée. Relisez la base.";

  it('base à relire : le lot absent n’est pas déclaré disparu, relecture proposée', () => {
    permettre(true);
    baseStore.setState({ etat: pret([lot(2)]), baseARelire: true });
    render(<FicheLotVue ligne={9} />);
    expect(screen.getByText(DOUTEUX)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
    expect(screen.queryByText(/n'existe plus/)).toBeNull();
  });

  it('base en repli : même message', () => {
    permettre(true);
    const etat = pret([lot(2)]) as unknown as { base: { repli: boolean } };
    etat.base.repli = true;
    baseStore.setState({ etat: etat as never, baseARelire: false });
    render(<FicheLotVue ligne={9} />);
    expect(screen.getByText(DOUTEUX)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
  });

  it('base à jour : « Ce lot n’existe plus dans votre base. » (inchangé)', () => {
    permettre(true);
    baseStore.setState({ etat: pret([lot(2)]), baseARelire: false });
    render(<FicheLotVue ligne={9} />);
    expect(screen.getByText("Ce lot n'existe plus dans votre base.")).toBeTruthy();
    expect(screen.queryByText(DOUTEUX)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Relire la base' })).toBeNull();
  });
});
