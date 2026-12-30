// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import type { EtatBase } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { capacitesStore } from '../../store/capacitesStore';
import { receptionStore } from '../../store/receptionStore';
import type { ReceptionEtat } from '../../store/receptionStore';
import { NOMS_CAPACITES } from '../../plateforme/types';
import type { Plateforme } from '../../plateforme/types';
import { classeurV2, etatPretV2, lotV2 } from '../../../tests/fabriques/baseDeTestV2';
import { Shell } from './Shell';
import { MESSAGE_FORMAT_ANCIEN } from '../../domaine/xlsx/erreurs';

afterEach(() => {
  cleanup();
  baseStore.setState({
    etat: { statut: 'chargement' },
    depot: null,
    db: null,
    ecritureEnCours: null,
    baseARelire: false,
  });
  useUiStore.getState().aller('reception');
});

// 04.5 C6 : l'écran Réception (store non démarré) annonce lui aussi le chargement ou l'erreur de
// la base ; on cible donc la région du bandeau par son texte.
const regionDe = (texte: string | RegExp, role: 'status' | 'alert'): HTMLElement =>
  screen.getByText(texte).closest(`[role="${role}"]`) as HTMLElement;

const NB_LOTS = 12;

function pret(options: { repli?: boolean; bandeauFormat2?: boolean } = {}): EtatBase {
  const lots = Array.from({ length: NB_LOTS }, (_, i) => lotV2(i + 2));
  const e = etatPretV2(classeurV2(lots), options);
  if (e.statut !== 'pret') throw new Error('état prêt attendu');
  return {
    ...e,
    base: {
      ...e.base,
      seqPointeur: 4,
      version: {
        assetId: 'a',
        sha256: '0'.repeat(64),
        octets: 1,
        seq: 3,
        enregistreLe: '2026-12-04T10:00:00Z',
        origine: 'ecriture',
      },
    },
  };
}

describe('Shell', () => {
  it('rend les 6 entrées principales du rail, « Tableau de bord » après « Stock »', () => {
    render(<Shell />);
    const rail = screen.getByRole('navigation', { name: 'Navigation principale' });
    const noms = within(rail)
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'));
    for (const nom of [
      'Réception',
      'Sorties',
      'Stock',
      'Tableau de bord',
      "Exporter l'Excel",
      'Réglages',
    ]) {
      expect(noms).toContain(nom);
    }
    expect(noms.indexOf('Tableau de bord')).toBe(noms.indexOf('Stock') + 1);
  });

  it('les cinq onglets du téléphone, dans l’ordre', () => {
    render(<Shell />);
    const onglets = screen.getByRole('navigation', { name: 'Navigation mobile' });
    expect(
      within(onglets)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Réception', 'Sorties', 'Stock', 'Tableau', 'Plus']);
  });

  it('« Tableau de bord » ouvre l’écran, avec son titre et l’entrée active', () => {
    baseStore.setState({ etat: etatPretV2(classeurV2([lotV2(2)])) });
    render(<Shell />);
    const rail = screen.getByRole('navigation', { name: 'Navigation principale' });
    const entree = within(rail).getByRole('button', { name: 'Tableau de bord' });
    fireEvent.click(entree);
    expect(location.hash).toBe('#tableau');
    expect(entree.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('heading', { level: 2, name: 'Tableau de bord' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Stock par espèce' })).toBeTruthy();
  });

  it('sur la fiche espèce, le rail et l’onglet du tableau de bord restent actifs', () => {
    useUiStore.getState().ouvrirEspece(2);
    render(<Shell />);
    const rail = screen.getByRole('navigation', { name: 'Navigation principale' });
    const onglets = screen.getByRole('navigation', { name: 'Navigation mobile' });
    const entree = within(rail).getByRole('button', { name: 'Tableau de bord' });
    expect(entree.getAttribute('aria-current')).toBe('page');
    const onglet = within(onglets).getByRole('button', { name: 'Tableau' });
    expect(onglet.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('heading', { level: 2, name: 'Fiche espèce' })).toBeTruthy();
  });

  it('à #espece/l2 : la fiche de l’espèce, sous le titre « Fiche espèce »', () => {
    baseStore.setState({ etat: etatPretV2(classeurV2([lotV2(2)])) });
    useUiStore.getState().ouvrirEspece(2);
    render(<Shell />);
    expect(screen.getByRole('heading', { level: 2, name: 'Fiche espèce' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Exemplum montanum' })).toBeTruthy();
    expect(screen.queryByText(/prochaine version/)).toBeNull();
  });

  it('rend l’écran Aide avec son titre et son contenu', () => {
    useUiStore.setState({ ecran: 'aide', ligneLot: null, ficheOuverte: null });
    render(<Shell />);
    expect(screen.getByRole('heading', { level: 2, name: 'Aide' })).toBeTruthy();
    expect(screen.getByText('Ajouter des fiches par photo')).toBeTruthy();
  });

  it('le rail contient un bouton Aide', () => {
    render(<Shell />);
    expect(screen.getAllByRole('button', { name: 'Aide' }).length).toBeGreaterThan(0);
  });

  it('cliquer Réglages met location.hash à #reglages', () => {
    render(<Shell />);
    const rail = screen.getByRole('navigation', { name: 'Navigation principale' });
    fireEvent.click(within(rail).getByRole('button', { name: 'Réglages' }));
    expect(location.hash).toBe('#reglages');
  });

  it('rend l’écran Sorties à la place de l’annonce « prochaine version »', () => {
    baseStore.setState({ etat: etatPretV2(classeurV2([lotV2(2)])) });
    useUiStore.setState({ ecran: 'sorties', ligneLot: null, ficheOuverte: null });
    render(<Shell />);
    expect(screen.getByRole('heading', { level: 2, name: 'Sorties' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Nouveau mouvement' })).toBeTruthy();
    expect(screen.queryByText(/prochaine version/)).toBeNull();
  });

  it('chargement : « Ouverture de votre base… » dans un status', () => {
    baseStore.setState({ etat: { statut: 'chargement' } });
    render(<Shell />);
    expect(regionDe(/Ouverture de votre base…/, 'status')).toBeTruthy();
  });

  it('pret : compteur en en-tête et en pied de rail', () => {
    baseStore.setState({ etat: pret() });
    render(<Shell />);
    expect(screen.getByRole('banner').textContent).toMatch(/12 lots/);
    expect(screen.getByRole('navigation', { name: 'Navigation principale' }).textContent).toMatch(
      /Base : 12 lots · format 2/,
    );
  });

  it('compteurs : l’état v2 affiche le vrai nombre de lots (jamais 0)', () => {
    baseStore.setState({ etat: pret() });
    render(<Shell />);
    expect(screen.getByRole('banner').textContent).not.toMatch(/\b0 lots/);
    expect(screen.getByRole('banner').textContent).toContain('12 lots');
  });

  it('repli : bandeau lecture seule avec Réessayer et Repartir', () => {
    baseStore.setState({ etat: pret({ repli: true }) });
    render(<Shell />);
    const alerte = screen.getByText(/lecture seule/).closest('[role="alert"]') as HTMLElement;
    expect(alerte.textContent).toContain('n° 3');
    expect(within(alerte).getByRole('button', { name: 'Réessayer' })).toBeTruthy();
    expect(within(alerte).getByRole('button', { name: 'Repartir de cette version…' })).toBeTruthy();
  });

  it('repli : confirmation en deux temps puis accepterRepli une seule fois', async () => {
    const accepter = vi.fn(async () => ({
      ok: true as const,
      version: { seq: 5 },
      base: null,
    }));
    baseStore.setState({
      etat: pret({ repli: true }),
      accepterRepli: accepter as never,
    });
    render(<Shell />);
    fireEvent.click(screen.getByRole('button', { name: 'Repartir de cette version…' }));
    expect(screen.getByText(/seront perdues/)).toBeTruthy();
    expect(accepter).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, repartir de cette version' }));
    await waitFor(() => expect(accepter).toHaveBeenCalledTimes(1));
    baseStore.setState({ etat: pret() });
    await screen.findByText(/Votre base repart de la version n° 5\./);
    expect(regionDe(/Votre base repart de la version n° 5\./, 'status')).toBeTruthy();
  });

  it('repli : Annuler referme la confirmation ; échec annoncé', async () => {
    baseStore.setState({
      etat: pret({ repli: true }),
      accepterRepli: vi.fn(async () => ({ ok: false as const, message: 'Raté.' })),
    });
    render(<Shell />);
    fireEvent.click(screen.getByRole('button', { name: 'Repartir de cette version…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByText(/seront perdues/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Repartir de cette version…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, repartir de cette version' }));
    expect((await screen.findByText('Raté.')).getAttribute('role')).toBe('alert');
  });

  it('repli : Repartir désactivé pendant une écriture', () => {
    baseStore.setState({ etat: pret({ repli: true }), ecritureEnCours: 'reception' });
    render(<Shell />);
    const bouton = screen.getByRole('button', { name: 'Repartir de cette version…' });
    expect((bouton as HTMLButtonElement).disabled).toBe(true);
  });

  it('base à relire : bandeau et bouton Relire la base', () => {
    const relire = vi.fn(async () => 'ok' as const);
    baseStore.setState({ etat: pret(), baseARelire: true, relire });
    render(<Shell />);
    expect(
      regionDe(
        /La base affichée n'a pas encore été relue après le dernier enregistrement\./,
        'status',
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Relire la base' }));
    expect(relire).toHaveBeenCalled();
  });

  it('base nominale : aucun bandeau de repli ni de relecture', () => {
    baseStore.setState({ etat: pret() });
    render(<Shell />);
    expect(screen.queryByText(/lecture seule/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Relire la base' })).toBeNull();
  });

  it('erreur injoignable : message et Réessayer', () => {
    const reessayer = vi.fn(async () => undefined);
    baseStore.setState({
      etat: { statut: 'erreur', code: 'injoignable', message: 'Impossible de joindre votre base.' },
      reessayer,
    });
    render(<Shell />);
    const alerte = screen
      .getAllByRole('alert')
      .find((a) => a.querySelector('button') !== null) as HTMLElement;
    expect(alerte.textContent).toContain('Impossible de joindre votre base.');
    fireEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }));
    expect(reessayer).toHaveBeenCalled();
  });

  it('erreur base_introuvable : Réparer mène aux réglages ; aucun lot affiché', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'base_introuvable', message: 'Votre base est introuvable.' },
    });
    render(<Shell />);
    fireEvent.click(screen.getByRole('button', { name: 'Réparer' }));
    expect(location.hash).toBe('#reglages');
    expect(screen.queryByText(/ lots/)).toBeNull();
  });

  it('erreur sans action : message seul', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'annexe_absente', message: 'Base préparée introuvable.' },
    });
    render(<Shell />);
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Réparer' })).toBeNull();
  });
});

describe('EtatBase : relecture en état d’erreur (04.5 C9)', () => {
  // Lu à la collecte : la vraie relecture du store (un test plus haut la remplace par un espion).
  const relireOrigine = baseStore.getState().relire;
  function baseRelue() {
    const e = pret() as unknown as { base: Record<string, unknown> };
    return {
      ...e.base,
      confirmee: true,
      seqPointeur: 5,
      version: {
        assetId: 'b',
        sha256: '0'.repeat(64),
        octets: 1,
        seq: 5,
        enregistreLe: '2026-12-08T10:00:00Z',
        origine: 'restauration',
      },
    };
  }

  it('base_introuvable avec un dépôt : « Relire la base » à côté de « Réparer », et la relecture débloque', async () => {
    const charger = vi.fn(async () => baseRelue());
    baseStore.setState({
      etat: { statut: 'erreur', code: 'base_introuvable', message: 'Votre base est introuvable.' },
      depot: { charger } as never,
      relire: relireOrigine,
    });
    render(<Shell />);
    const alerte = screen.getAllByRole('alert')[0]!;
    expect(within(alerte).getByRole('button', { name: 'Réparer' })).toBeTruthy();
    fireEvent.click(within(alerte).getByRole('button', { name: 'Relire la base' }));
    await waitFor(() => expect(baseStore.getState().etat.statut).toBe('pret'));
    expect(charger).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Votre base est introuvable.')).toBeNull();
  });

  it('injoignable : « Réessayer » seul, pas de doublon « Relire la base »', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'injoignable', message: 'Impossible de joindre votre base.' },
      depot: { charger: vi.fn() } as never,
    });
    render(<Shell />);
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Relire la base' })).toBeNull();
  });

  it('capacite_absente : pas de « Relire la base »', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'capacite_absente', message: 'Stockage indisponible.' },
      depot: { charger: vi.fn() } as never,
    });
    render(<Shell />);
    expect(screen.queryByRole('button', { name: 'Relire la base' })).toBeNull();
  });

  it('dépôt nul : pas de « Relire la base »', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'base_introuvable', message: 'Votre base est introuvable.' },
      depot: null,
    });
    render(<Shell />);
    expect(screen.queryByRole('button', { name: 'Relire la base' })).toBeNull();
  });
});

describe('Shell : focus après « Compris » (10-02, D-12)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    receptionStore.setState({ fiches: [], indices: {} });
    useUiStore.getState().fermerFiche();
    localStorage.removeItem('siras.bulle-ocre-vue');
  });

  const attendreFocusSurLeTitre = (nom: string): void => {
    const titre = screen.getByRole('heading', { level: 2, name: nom });
    expect(document.activeElement).toBe(titre);
    expect(titre.getAttribute('tabindex')).toBe('-1');
  };

  it('bandeau du format 2 : le bandeau part, le titre prend le focus sans défiler', () => {
    baseStore.setState({ etat: pret({ bandeauFormat2: true }) });
    useUiStore.getState().aller('stock');
    render(<Shell />);
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    fireEvent.click(screen.getByRole('button', { name: 'Compris' }));
    expect(screen.queryByText(/Votre base est au format 2/)).toBeNull();
    attendreFocusSurLeTitre('Stock');
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('bulle des champs en ocre : même résultat', () => {
    baseStore.setState({ etat: etatPretV2(classeurV2([])) });
    useUiStore.getState().aller('reception');
    receptionStore.setState({
      statut: 'pret',
      fiches: [
        {
          schema: 1,
          id: 'f1',
          statut: 'a_valider',
          source: 'photo',
          creeLe: '2026-12-07T08:00:00Z',
          majLe: '2026-12-07T08:00:00Z',
          photo: { assetId: 'asset-f1', largeur: 10, hauteur: 10, octets: 10 },
          lecture: null,
          erreurLecture: null,
          saisie: { textes: {}, origineNumero: 'saisi', horsListe: [] },
          journal: null,
          resultat: null,
        },
      ],
      indices: { f1: { espece: { confiance: 'illisible', brut: null } } },
      nonSauvegardees: new Set(),
      enregistrementEnCours: null,
      controler: () => null,
    } as Partial<ReceptionEtat>);
    useUiStore.getState().ouvrirFiche('f1');
    render(<Shell />);
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    fireEvent.click(screen.getByRole('button', { name: 'Compris' }));
    expect(screen.queryByText('Les champs en ocre sont à vérifier')).toBeNull();
    attendreFocusSurLeTitre('Réception');
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });
});

describe('Shell : pastille et ancien format (10-02, D-13)', () => {
  const ancienFormat: EtatBase = {
    statut: 'erreur',
    code: 'format_ancien',
    message: MESSAGE_FORMAT_ANCIEN,
  };

  afterEach(() => {
    capacitesStore.setState({ etat: 'chargement', plateforme: null });
  });

  it('Réception : le message d’ancien format n’apparaît qu’une fois, dans le bandeau', () => {
    baseStore.setState({ etat: ancienFormat });
    receptionStore.setState({ statut: 'inactif' });
    useUiStore.getState().aller('reception');
    render(<Shell />);
    expect(screen.getByText(MESSAGE_FORMAT_ANCIEN).closest('[role="alert"]')).toBeTruthy();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it("aucune capacité manquante : « Base à l'ancien format », jamais « Tout est disponible »", () => {
    baseStore.setState({ etat: ancienFormat });
    render(<Shell />);
    const lien = screen.getByRole('link', { name: "Base à l'ancien format" });
    expect(lien.getAttribute('href')).toBe('#reglages');
    expect(lien.className).toContain('pastille-attention');
    expect(screen.queryByText('Tout est disponible')).toBeNull();
  });

  it("capacités manquantes : leur compte reste, même à l'ancien format", () => {
    capacitesStore.setState({
      etat: 'pret',
      plateforme: {
        capacites: Object.fromEntries(NOMS_CAPACITES.map((n) => [n, { statut: 'absente' }])),
      } as unknown as Plateforme,
    });
    baseStore.setState({ etat: ancienFormat });
    render(<Shell />);
    const n = NOMS_CAPACITES.length;
    expect(screen.getByRole('link', { name: `${n} capacités manquantes` })).toBeTruthy();
    expect(screen.queryByText("Base à l'ancien format")).toBeNull();
  });
});
