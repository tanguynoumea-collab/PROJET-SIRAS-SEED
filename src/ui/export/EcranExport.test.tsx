// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { capacitesStore } from '../../store/capacitesStore';
import type { EtatBase } from '../../store/baseStore';
import type { Plateforme } from '../../plateforme/types';
import { EcranExport } from './EcranExport';

vi.mock('../../domaine/base/signature', () => ({
  preparerExport: vi.fn(async (octets: Uint8Array) => ({
    octets,
    nom: 'Stock_graines_2026-12-04.xlsx',
  })),
}));

let refus: unknown = null;
const save = vi.fn((arg: { filename: string; data: Blob }) =>
  refus && arg ? Promise.reject(refus) : Promise.resolve({ status: 'saved' }),
);

function plateforme(dispo: boolean): Plateforme {
  const cap = (nom: string, ok: boolean) => ({ nom, statut: ok ? 'disponible' : 'absente' });
  return {
    mode: 'factice',
    capacites: {
      sample: cap('sample', true),
      assets: cap('assets', true),
      db: cap('db', true),
      downloads: cap('downloads', dispo),
    },
    sample: null,
    assets: null,
    db: null,
    downloads: dispo ? { save } : null,
    lireAssetTexte: null,
    lireAssetBlob: null,
    limitesSample: null,
  } as unknown as Plateforme;
}

function pret(assetId = 'a1'): EtatBase {
  return {
    statut: 'pret',
    base: { octets: new Uint8Array([1, 2, 3]), version: { assetId } },
    index: { lignes: [] },
    anomalies: new Map(),
    bienvenue: false,
  } as unknown as EtatBase;
}

function poser(dispo: boolean, etat: EtatBase) {
  capacitesStore.setState({ etat: 'pret', plateforme: plateforme(dispo) });
  baseStore.setState({ etat });
}

beforeEach(() => {
  refus = null;
  save.mockClear();
});
afterEach(() => {
  cleanup();
  capacitesStore.setState({ etat: 'chargement', plateforme: null });
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, db: null });
});

async function bouton() {
  const b = (await screen.findByRole('button', {
    name: /Télécharger le classeur Excel/,
  })) as HTMLButtonElement;
  await waitFor(() => expect(b.disabled).toBe(false));
  return b;
}

describe('EcranExport', () => {
  it("prépare puis télécharge d'un clic, un seul appel", async () => {
    poser(true, pret());
    render(<EcranExport />);
    const b = await bouton();
    expect(screen.getByText('Stock_graines_2026-12-04.xlsx')).toBeTruthy();
    fireEvent.click(b);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]![0].filename).toBe('Stock_graines_2026-12-04.xlsx');
    expect(save.mock.calls[0]![0].data).toBeInstanceOf(Blob);
    expect(
      await screen.findByText('Fichier téléchargé : Stock_graines_2026-12-04.xlsx'),
    ).toBeTruthy();
  });

  it("l'horloge injectée fournit la date de l'export", async () => {
    const { preparerExport } = await import('../../domaine/base/signature');
    vi.mocked(preparerExport).mockClear();
    poser(true, pret());
    render(<EcranExport horloge={() => new Date('2026-12-14T10:00:00')} />);
    await bouton();
    expect(vi.mocked(preparerExport).mock.calls[0]![1]).toEqual(new Date('2026-12-14T10:00:00'));
  });

  it.each([
    ['declined', 'Téléchargement annulé.'],
    ['host_unavailable', "Ouvrez l'app dans un navigateur ou sur un ordinateur pour télécharger."],
    ['rate_limited', "Trop de téléchargements d'affilée : réessayez dans un instant."],
    ['too_large', 'Le téléchargement a été refusé : réessayez.'],
  ])('code %s expliqué calmement, sans alerte', async (code, texte) => {
    refus = Object.assign(new Error('refus'), { code });
    poser(true, pret());
    render(<EcranExport />);
    fireEvent.click(await bouton());
    expect(await screen.findByText(texte)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('downloads absent : bouton désactivé, raison et lien', () => {
    poser(false, pret());
    render(<EcranExport />);
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Le téléchargement n'est pas disponible ici.")).toBeTruthy();
    expect(screen.getByRole('link', { name: "Voir l'état de l'app" }).getAttribute('href')).toBe(
      '#reglages',
    );
  });

  it('base non prête : bouton désactivé et raison', () => {
    poser(true, { statut: 'chargement' });
    render(<EcranExport />);
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Votre base n'est pas encore ouverte.")).toBeTruthy();
  });

  it('nouvelle version de la base : export repréparé', async () => {
    const { preparerExport } = await import('../../domaine/base/signature');
    poser(true, pret('a1'));
    render(<EcranExport />);
    await bouton();
    const avant = vi.mocked(preparerExport).mock.calls.length;
    baseStore.setState({ etat: pret('a2') });
    await waitFor(() => expect(vi.mocked(preparerExport).mock.calls.length).toBe(avant + 1));
  });

  it("export d'avant une écriture : retiré aussitôt, le nouveau prend sa place", async () => {
    const { preparerExport } = await import('../../domaine/base/signature');
    poser(true, pret('a1'));
    render(<EcranExport />);
    const b = await bouton();
    const ancien = 'Stock_graines_2026-12-04.xlsx';
    expect(screen.getByText(ancien)).toBeTruthy();

    // La seconde préparation reste en attente.
    let finir: (p: { octets: Uint8Array; nom: string }) => void = () => {};
    vi.mocked(preparerExport).mockImplementationOnce(
      () => new Promise((resoudre) => (finir = resoudre)),
    );
    act(() => baseStore.setState({ etat: pret('a2') }));
    expect(b.disabled).toBe(true);
    expect(screen.queryByText(ancien)).toBeNull();
    fireEvent.click(b);
    expect(save).not.toHaveBeenCalled();

    const nouveau = 'Stock_graines_2026-12-05.xlsx';
    await act(async () => finir({ octets: new Uint8Array(5), nom: nouveau }));
    expect(b.disabled).toBe(false);
    expect(screen.getByText(nouveau)).toBeTruthy();
    fireEvent.click(b);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]![0].filename).toBe(nouveau);
    expect(save.mock.calls[0]![0].data.size).toBe(5);
    expect(await screen.findByText(`Fichier téléchargé : ${nouveau}`)).toBeTruthy();
  });
});

describe('EcranExport : base en repli ou à relire (04.5 C4)', () => {
  const AVERTISSEMENT =
    "Cet export peut ne pas contenir vos derniers enregistrements. Relisez la base avant d'exporter.";

  afterEach(() => {
    baseStore.setState({ baseARelire: false });
  });

  function enRepli(): EtatBase {
    const e = pret() as unknown as { base: { repli: boolean } };
    e.base.repli = true;
    return e as unknown as EtatBase;
  }

  it('base à relire : avertissement, relecture proposée, export toujours possible', async () => {
    poser(true, pret());
    baseStore.setState({ baseARelire: true });
    render(<EcranExport />);
    expect(screen.getByRole('alert').textContent).toContain(AVERTISSEMENT);
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
    const b = await bouton();
    expect(b.disabled).toBe(false);
  });

  it('base en repli : même avertissement', () => {
    poser(true, enRepli());
    render(<EcranExport />);
    expect(screen.getByRole('alert').textContent).toContain(AVERTISSEMENT);
  });

  it('base à jour : aucun avertissement', async () => {
    poser(true, pret());
    render(<EcranExport />);
    await bouton();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(AVERTISSEMENT)).toBeNull();
  });
});
