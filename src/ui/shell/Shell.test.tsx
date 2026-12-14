// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import type { EtatBase } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { lot, pret as pretAvecLots } from '../stock/baseDeTest';
import { classeurV2, etatPretV2, lotV2 } from '../stock/baseDeTestV2';
import { Shell } from './Shell';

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

function pret(options: { repli?: boolean; bienvenue?: boolean } = {}): EtatBase {
  return {
    statut: 'pret',
    base: {
      repli: options.repli ?? false,
      confirmee: true,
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
    index: { lignes: new Array(2801).fill(null) },
    anomalies: new Map(),
    bienvenue: options.bienvenue ?? false,
  } as unknown as EtatBase;
}

describe('Shell', () => {
  it('rend les 5 entrées du rail', () => {
    render(<Shell />);
    const rail = screen.getByRole('navigation', { name: 'Navigation principale' });
    for (const nom of ['Réception', 'Sorties', 'Stock', "Exporter l'Excel", 'Réglages']) {
      expect(within(rail).getByRole('button', { name: nom })).toBeTruthy();
    }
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
    expect(screen.getByRole('banner').textContent).toMatch(/2\s801 lots/);
    expect(screen.getByRole('navigation', { name: 'Navigation principale' }).textContent).toMatch(
      /Base : 2\s801 lots/,
    );
  });

  it('bienvenue : message et bouton Compris', () => {
    const masquer = vi.fn(async () => undefined);
    baseStore.setState({ etat: pret({ bienvenue: true }), masquerBienvenue: masquer });
    render(<Shell />);
    expect(screen.getByText(/Votre base est prête : 2\s801 lots/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Compris' }));
    expect(masquer).toHaveBeenCalled();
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
    const e = pretAvecLots([lot(2)]) as unknown as { base: Record<string, unknown> };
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
