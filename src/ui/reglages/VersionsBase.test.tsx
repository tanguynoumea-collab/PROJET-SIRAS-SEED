// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ErreurDepot, MESSAGES_DEPOT } from '../../base/erreurs';
import type { Depot } from '../../base/types';
import type { FicheReception } from '../../base/reception';
import { receptionStore } from '../../store/receptionStore';
import type { Plateforme } from '../../plateforme/types';
import { baseStore } from '../../store/baseStore';
import type { EtatBase } from '../../store/baseStore';
import { capacitesStore } from '../../store/capacitesStore';
import { VersionsBase } from './VersionsBase';

function plateforme(assets: boolean): Plateforme {
  const c = (nom: string, ok: boolean) => ({ nom, statut: ok ? 'disponible' : 'absente' });
  return {
    mode: 'factice',
    capacites: {
      sample: c('sample', true),
      assets: c('assets', assets),
      db: c('db', true),
      downloads: c('downloads', true),
    },
  } as unknown as Plateforme;
}

const version = (seq: number) => ({
  assetId: `a${seq}`,
  sha256: '0'.repeat(64),
  octets: 1,
  seq,
  enregistreLe: '2026-12-04T10:32:00',
  origine: 'ecriture' as const,
});

// Espèces fictives : seules comptent celles qui ont un attribut renseigné.
const especes = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const vide = { etat: 'non_renseigne' };
    return {
      ligne: i + 2,
      espece: `Fictiva ${i}`,
      famille: { etat: 'renseigne', valeur: 'Fictaceae' },
      port: vide,
      endemisme: vide,
      milieu: vide,
      typeGraine: vide,
      dureeConservation: vide,
      seuilMinimal: vide,
    };
  });

function pret(): EtatBase {
  return {
    statut: 'pret',
    base: {
      octets: new Uint8Array([1]),
      classeurV2: { lots: new Array(12), mouvements: new Array(2), attributsEspeces: [] },
      seqPointeur: 4,
      version: version(4),
      precedentes: [version(3), version(2)],
    },
    vue: { lots: new Array(12) },
  } as unknown as EtatBase;
}

function pretV2(): EtatBase {
  const e = pret();
  if (e.statut !== 'pret') throw new Error('état attendu : prêt');
  return {
    ...e,
    base: {
      ...e.base,
      classeurV2: { lots: new Array(3), mouvements: new Array(2), attributsEspeces: [] },
    },
    vue: { lots: new Array(3) },
  } as unknown as EtatBase;
}

function poser(depot: Partial<Depot>, assets = true) {
  capacitesStore.setState({ etat: 'pret', plateforme: plateforme(assets) });
  baseStore.setState({ etat: pret(), depot: depot as Depot });
}

afterEach(() => {
  cleanup();
  capacitesStore.setState({ etat: 'chargement', plateforme: null });
  baseStore.setState({
    etat: { statut: 'chargement' },
    depot: null,
    db: null,
    ecritureEnCours: null,
    baseARelire: false,
  });
});

describe('VersionsBase : retour à une version gardée', () => {
  it('chaque version gardée propose le retour, pas la version en cours', () => {
    poser({});
    render(<VersionsBase />);
    expect(screen.getAllByRole('button', { name: 'Revenir à cette version…' })).toHaveLength(2);
  });

  it('confirmation avec écart, puis revenirAVersion une seule fois et annonce', async () => {
    const lireVersion = vi.fn(async (v) => ({
      version: v,
      octets: new Uint8Array(),
      classeurV2: { lots: new Array(10), mouvements: new Array(2), attributsEspeces: [] },
    }));
    const revenir = vi.fn(async () => ({
      ok: true as const,
      version: { seq: 5 },
      base: null,
    }));
    poser({ lireVersion } as never);
    baseStore.setState({ revenirAVersion: revenir as never });
    render(<VersionsBase />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Revenir à cette version…' })[0]!);
    const dialogue = await screen.findByRole('alertdialog');
    expect(dialogue.textContent).toContain(
      'Cette version : 10 lots, 2 mouvements, 0 espèce renseignée.',
    );
    expect(dialogue.textContent).toContain(
      'Votre base actuelle : 12 lots, 2 mouvements, 0 espèce renseignée.',
    );
    expect(dialogue.textContent).toContain('Revenir à cette version retirera 2 lots.');
    expect(dialogue.textContent).toContain('3 versions gardées');
    expect(revenir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, revenir à cette version' }));
    expect((await screen.findByText(/Votre base est revenue/)).textContent).toBe(
      'Votre base est revenue à la version n° 3 (nouvelle version n° 5).',
    );
    expect(revenir).toHaveBeenCalledTimes(1);
  });

  it('base v2 : la confirmation compte les lots et les mouvements, aRevalider lit les lots v2', async () => {
    const lotsV2 = new Array(1);
    const lireVersion = vi.fn(async (v) => ({
      version: v,
      octets: new Uint8Array(),
      classeurV2: { lots: lotsV2, mouvements: new Array(1), attributsEspeces: [] },
    }));
    const compter = vi.spyOn(receptionStore.getState(), 'compterARevalider');
    poser({ lireVersion } as never);
    baseStore.setState({ etat: pretV2() });
    render(<VersionsBase />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Revenir à cette version…' })[0]!);
    const dialogue = await screen.findByRole('alertdialog');
    expect(dialogue.textContent).toContain(
      'Cette version : 1 lot, 1 mouvement, 0 espèce renseignée.',
    );
    expect(dialogue.textContent).toContain(
      'Votre base actuelle : 3 lots, 2 mouvements, 0 espèce renseignée.',
    );
    expect(dialogue.textContent).toContain(
      'Revenir à cette version retirera 2 lots et 1 mouvement.',
    );
    expect(compter).toHaveBeenCalledWith(lotsV2);
    compter.mockRestore();
  });

  async function dialogueAvecEspeces(deLaVersion: number, actuelles: number): Promise<string> {
    const lireVersion = vi.fn(async (v) => ({
      version: v,
      octets: new Uint8Array(),
      classeurV2: {
        lots: new Array(10),
        mouvements: new Array(2),
        attributsEspeces: especes(deLaVersion),
      },
    }));
    poser({ lireVersion } as never);
    const e = pret();
    if (e.statut !== 'pret') throw new Error('état attendu : prêt');
    baseStore.setState({
      etat: {
        ...e,
        base: {
          ...e.base,
          classeurV2: { ...e.base.classeurV2, attributsEspeces: especes(actuelles) },
        },
      } as unknown as EtatBase,
    });
    render(<VersionsBase />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Revenir à cette version…' })[0]!);
    return (await screen.findByRole('alertdialog')).textContent ?? '';
  }

  it('perte d’espèces renseignées : annoncée dans le dialogue', async () => {
    const texte = await dialogueAvecEspeces(14, 20);
    expect(texte).toContain('Cette version : 10 lots, 2 mouvements, 14 espèces renseignées.');
    expect(texte).toContain('Votre base actuelle : 12 lots, 2 mouvements, 20 espèces renseignées.');
    expect(texte).toContain('Attention : 6 fiches espèce reviendront à leur ancien contenu.');
  });

  it('autant d’espèces renseignées : aucune phrase de perte', async () => {
    expect(await dialogueAvecEspeces(5, 5)).not.toMatch(/ancien contenu/);
  });

  it('échec du retour : message en alerte', async () => {
    const lireVersion = vi.fn(async (v) => ({
      version: v,
      octets: new Uint8Array(),
      classeurV2: { lots: [], mouvements: [], attributsEspeces: [] },
    }));
    poser({ lireVersion } as never);
    baseStore.setState({
      revenirAVersion: vi.fn(async () => ({ ok: false as const, message: 'Raté.' })),
    });
    render(<VersionsBase />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Revenir à cette version…' })[0]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Oui, revenir à cette version' }));
    expect((await screen.findByText('Raté.')).getAttribute('role')).toBe('alert');
  });

  it('issue inconnue : bouton « Relire la base », relecture annoncée en status', async () => {
    const lireVersion = vi.fn(async (v) => ({
      version: v,
      octets: new Uint8Array(),
      classeurV2: { lots: [], mouvements: [], attributsEspeces: [] },
    }));
    poser({ lireVersion } as never);
    const relire = vi.fn(async () => 'ok' as const);
    baseStore.setState({
      relire,
      revenirAVersion: vi.fn(async () => ({
        ok: false as const,
        message: MESSAGES_DEPOT.issue_inconnue,
        code: 'issue_inconnue' as const,
      })),
    });
    render(<VersionsBase />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Revenir à cette version…' })[0]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Oui, revenir à cette version' }));
    await screen.findByRole('alert');
    expect(screen.queryByText(/Vérifiez dans la base/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Relire la base' }));
    const msg = await screen.findByText('Base relue : 12 lots.');
    expect(msg.getAttribute('role')).toBe('status');
    expect(relire).toHaveBeenCalledTimes(1);
  });

  it('relecture en échec : message injoignable, bouton gardé et désactivé si écriture en cours', async () => {
    const lireVersion = vi.fn(async (v) => ({
      version: v,
      octets: new Uint8Array(),
      classeurV2: { lots: [], mouvements: [], attributsEspeces: [] },
    }));
    poser({ lireVersion } as never);
    baseStore.setState({
      relire: vi.fn(async () => 'echec' as const),
      revenirAVersion: vi.fn(async () => ({
        ok: false as const,
        message: 'x',
        code: 'issue_inconnue' as const,
      })),
    });
    render(<VersionsBase />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Revenir à cette version…' })[0]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Oui, revenir à cette version' }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Relire la base' }));
    expect(await screen.findByText(MESSAGES_DEPOT.injoignable)).toBeTruthy();
    baseStore.setState({ ecritureEnCours: 'sortie' });
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'Relire la base' }) as HTMLButtonElement).disabled,
      ).toBe(true),
    );
  });

  it('version illisible : alerte, revenirAVersion jamais appelé', async () => {
    const lireVersion = vi.fn(() => Promise.reject(new ErreurDepot('version_illisible')));
    const revenir = vi.fn();
    poser({ lireVersion } as never);
    baseStore.setState({ revenirAVersion: revenir as never });
    render(<VersionsBase />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Revenir à cette version…' })[0]!);
    expect((await screen.findByRole('alert')).textContent).toBe(MESSAGES_DEPOT.version_illisible);
    expect(revenir).not.toHaveBeenCalled();
  });

  it('assets absents ou écriture en cours : boutons désactivés', () => {
    poser({}, false);
    render(<VersionsBase />);
    for (const b of screen.getAllByRole('button', { name: 'Revenir à cette version…' })) {
      expect((b as HTMLButtonElement).disabled).toBe(true);
    }
    cleanup();
    poser({});
    baseStore.setState({ ecritureEnCours: 'sortie' });
    render(<VersionsBase />);
    for (const b of screen.getAllByRole('button', { name: 'Revenir à cette version…' })) {
      expect((b as HTMLButtonElement).disabled).toBe(true);
    }
  });
});

describe('VersionsBase : fiches à revalider (04.5 C2)', () => {
  const lotPresent = { numeroLot: '260101', espece: 'Acacia', dateReception: 46000 };
  const enregistree = (id: string, numero: string) =>
    ({
      schema: 1,
      id,
      statut: 'enregistree',
      source: 'photo',
      creeLe: '2026-12-07T08:00:00Z',
      majLe: '2026-12-07T08:00:00Z',
      photo: null,
      lecture: null,
      erreurLecture: null,
      saisie: { textes: {}, origineNumero: 'saisi', horsListe: [] },
      journal: { numeroRetenu: numero, especeEcrite: 'Acacia', dateReceptionSerie: 46000 },
      resultat: { numeroLot: numero, ligne: 2 },
    }) as unknown as FicheReception;

  afterEach(() => {
    receptionStore.setState({ fiches: [] });
  });

  async function confirmation(fiches: FicheReception[]): Promise<string> {
    receptionStore.setState({ fiches });
    const lireVersion = vi.fn(async (v) => ({
      version: v,
      octets: new Uint8Array(),
      classeurV2: { lots: [lotPresent], mouvements: [], attributsEspeces: [] },
    }));
    poser({ lireVersion } as never);
    render(<VersionsBase />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Revenir à cette version…' })[0]!);
    return (await screen.findByRole('alertdialog')).textContent ?? '';
  }

  it('une fiche enregistrée après cette version : phrase au singulier', async () => {
    const texte = await confirmation([enregistree('f1', '264904'), enregistree('f0', '260101')]);
    expect(texte).toContain('1 fiche enregistrée après cette version repassera à valider.');
  });

  it('deux fiches : phrase au pluriel', async () => {
    const texte = await confirmation([enregistree('f1', '264904'), enregistree('f2', '264905')]);
    expect(texte).toContain('2 fiches enregistrées après cette version repasseront à valider.');
  });

  it('aucune fiche concernée : pas de phrase sur les fiches', async () => {
    const texte = await confirmation([enregistree('f0', '260101')]);
    expect(texte).not.toMatch(/repasser/);
  });
});
