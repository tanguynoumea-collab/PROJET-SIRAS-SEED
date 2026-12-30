// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ErreurDepot, MESSAGES_DEPOT } from '../../base/erreurs';
import { validerExportSiras } from '../../domaine/base/signature';
import { baseStore } from '../../store/baseStore';
import type { EtatBase } from '../../store/baseStore';
import { capacitesStore } from '../../store/capacitesStore';
import type { Plateforme } from '../../plateforme/types';
import { Secours } from './Secours';
import { VersionsBase } from './VersionsBase';

vi.mock('../../domaine/base/signature', async (orig) => ({
  ...(await orig<typeof import('../../domaine/base/signature')>()),
  validerExportSiras: vi.fn(),
}));

const valider = vi.mocked(validerExportSiras);
const restaurer = vi.fn();
const lire = vi.fn(async () => new Uint8Array([9]));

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

// Espèces fictives : seules comptent celles qui ont un attribut renseigné.
const especes = (n: number, famille = 'Fictaceae') =>
  Array.from({ length: n }, (_, i) => {
    const vide = { etat: 'non_renseigne' };
    return {
      ligne: i + 2,
      espece: `Fictiva ${i}`,
      famille: { etat: 'renseigne', valeur: famille },
      port: vide,
      endemisme: vide,
      milieu: vide,
      typeGraine: vide,
      dureeConservation: vide,
      seuilMinimal: vide,
    };
  });

function pret(): EtatBase {
  const v = (seq: number) => ({
    assetId: `a${seq}`,
    seq,
    enregistreLe: '2026-12-04T10:32:00',
    origine: 'ecriture',
  });
  return {
    statut: 'pret',
    base: {
      octets: new Uint8Array([1]),
      classeurV2: { lots: new Array(2801), mouvements: new Array(181), attributsEspeces: [] },
      seqPointeur: 4,
      version: v(4),
      precedentes: [v(3), v(2)],
    },
    vue: { lots: new Array(2801) },
  } as unknown as EtatBase;
}

// Base au format 2 : 3 lots et 2 mouvements (la vue compte les lots).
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

function poser(assets = true) {
  capacitesStore.setState({ etat: 'pret', plateforme: plateforme(assets) });
  baseStore.setState({ etat: pret(), depot: { restaurer } as never });
}

async function choisir() {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, {
    target: { files: [new File([new Uint8Array([9])], 'x.xlsx')] },
  });
}

const resumeOk = {
  ok: true as const,
  octets: new Uint8Array([9]),
  classeurV2: {
    lots: new Array(2801),
    mouvements: new Array(181),
    attributsEspeces: [],
  } as never,
  resume: {
    lots: 2801,
    mouvements: 181,
    exporteLe: '2026-12-04T09:00:00.000Z',
    empreinte: 'e',
    especesRenseignees: 0,
  },
};

beforeEach(() => {
  restaurer.mockReset();
  valider.mockReset();
});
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

describe('Secours', () => {
  it('fichier refusé : message, aucun appel à restaurer', async () => {
    poser();
    valider.mockResolvedValue({
      ok: false,
      code: 'non_signe',
      message: "Ce fichier n'a pas été exporté par SIRAS Seed.",
    });
    render(<Secours lire={lire} />);
    await choisir();
    expect((await screen.findByRole('alert')).textContent).toContain('pas été exporté');
    expect(restaurer).not.toHaveBeenCalled();
  });

  it('résumé, deux temps, puis restauration et remplacement', async () => {
    poser();
    valider.mockResolvedValue(resumeOk);
    const base = { classeurV2: { lots: new Array(2801) } };
    restaurer.mockResolvedValue({ version: { seq: 5 }, base });
    const remplacer = vi.spyOn(baseStore.getState(), 'remplacer').mockImplementation(() => true);
    render(<Secours lire={lire} />);
    await choisir();
    expect(
      await screen.findByText(
        /2 801 lots, 181 mouvements, 0 espèce renseignée\. Votre base actuelle : 2 801 lots, 181 mouvements, 0 espèce renseignée\./,
      ),
    ).toBeTruthy();
    expect(restaurer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Restaurer ce fichier…' }));
    expect(
      screen.getByText(
        /Votre base sera remplacée par ce fichier\. Votre version actuelle reste récupérable dans Réglages › Votre base › « Revenir à cette version », tant qu'elle fait partie des 3 versions gardées \(environ deux enregistrements\)\./,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/parmi les 3 versions gardées/)).toBeNull();
    expect(restaurer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, remplacer ma base par ce fichier' }));
    expect(await screen.findByText('Base restaurée : 2 801 lots.')).toBeTruthy();
    expect(restaurer).toHaveBeenCalledTimes(1);
    expect(restaurer.mock.calls[0]?.[1]).toEqual({ seqAttendu: 4 });
    expect(remplacer).toHaveBeenCalledWith(base);
  });

  it('base v2 : lots et mouvements, export v2 et fin de restauration comptés en v2', async () => {
    capacitesStore.setState({ etat: 'pret', plateforme: plateforme(true) });
    baseStore.setState({ etat: pretV2(), depot: { restaurer } as never });
    valider.mockResolvedValue({
      ...resumeOk,
      resume: { ...resumeOk.resume, lots: 5, mouvements: 4 },
    });
    restaurer.mockResolvedValue({
      version: { seq: 5 },
      base: { classeurV2: { lots: new Array(5) } },
    });
    vi.spyOn(baseStore.getState(), 'remplacer').mockImplementation(() => true);
    render(<Secours lire={lire} />);
    await choisir();
    expect(
      await screen.findByText(
        /5 lots, 4 mouvements, 0 espèce renseignée\. Votre base actuelle : 3 lots, 2 mouvements, 0 espèce renseignée\./,
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restaurer ce fichier…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, remplacer ma base par ce fichier' }));
    expect(await screen.findByText('Base restaurée : 5 lots.')).toBeTruthy();
  });

  async function choisirAvecEspeces(duFichier: number, deLaBase: number, famille?: string) {
    poser();
    const e = pret();
    if (e.statut !== 'pret') throw new Error('état attendu : prêt');
    baseStore.setState({
      etat: {
        ...e,
        base: {
          ...e.base,
          classeurV2: { ...e.base.classeurV2, attributsEspeces: especes(deLaBase) },
        },
      } as unknown as EtatBase,
    });
    valider.mockResolvedValue({
      ...resumeOk,
      classeurV2: { attributsEspeces: especes(duFichier, famille) } as never,
      resume: { ...resumeOk.resume, especesRenseignees: duFichier },
    });
    render(<Secours lire={lire} />);
    await choisir();
    await screen.findByRole('button', { name: 'Restaurer ce fichier…' });
  }

  it('perte d’espèces renseignées : annoncée avant et pendant la confirmation', async () => {
    await choisirAvecEspeces(14, 20);
    expect(
      screen.getByText(
        /14 espèces renseignées\. Votre base actuelle : 2 801 lots, 181 mouvements, 20 espèces renseignées\./,
      ),
    ).toBeTruthy();
    const perte = 'Attention : 6 fiches espèce reviendront à leur ancien contenu.';
    expect(screen.getByText(perte)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restaurer ce fichier…' }));
    expect(screen.getByText(perte)).toBeTruthy();
    expect(restaurer).not.toHaveBeenCalled();
  });

  it('autant d’espèces, une valeur corrigée depuis : annoncée quand même', async () => {
    await choisirAvecEspeces(20, 20, 'Anciennaceae');
    expect(screen.getByText(/20 fiches espèce reviendront à leur ancien contenu/)).toBeTruthy();
  });

  it('fiches espèce identiques : aucune phrase de perte', async () => {
    await choisirAvecEspeces(20, 20);
    expect(screen.queryByText(/ancien contenu/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Restaurer ce fichier…' }));
    expect(screen.queryByText(/ancien contenu/)).toBeNull();
  });

  it('Annuler : restaurer jamais appelé', async () => {
    poser();
    valider.mockResolvedValue(resumeOk);
    render(<Secours lire={lire} />);
    await choisir();
    fireEvent.click(await screen.findByRole('button', { name: 'Restaurer ce fichier…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(
      screen.queryByRole('button', { name: 'Oui, remplacer ma base par ce fichier' }),
    ).toBeNull();
    expect(restaurer).not.toHaveBeenCalled();
  });

  it('erreur du dépôt : son message, base inchangée', async () => {
    poser();
    valider.mockResolvedValue(resumeOk);
    restaurer.mockImplementation(() => Promise.reject(new ErreurDepot('verrou_occupe')));
    const remplacer = vi.spyOn(baseStore.getState(), 'remplacer').mockImplementation(() => true);
    render(<Secours lire={lire} />);
    await choisir();
    fireEvent.click(await screen.findByRole('button', { name: 'Restaurer ce fichier…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, remplacer ma base par ce fichier' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Un autre onglet enregistre');
    expect(remplacer).not.toHaveBeenCalled();
  });

  it('base non prête : le seq est lu au choix du fichier, avant la confirmation', async () => {
    capacitesStore.setState({ etat: 'pret', plateforme: plateforme(true) });
    const lireSeqCourant = vi.fn(async () => 7);
    baseStore.setState({ depot: { restaurer, lireSeqCourant } as never });
    valider.mockResolvedValue(resumeOk);
    restaurer.mockResolvedValue({ version: { seq: 8 }, base: null });
    render(<Secours lire={lire} />);
    await choisir();
    fireEvent.click(await screen.findByRole('button', { name: 'Restaurer ce fichier…' }));
    expect(lireSeqCourant).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Oui, remplacer ma base par ce fichier' }));
    expect(
      await screen.findByText('Base restaurée. Elle sera relue avant le prochain enregistrement.'),
    ).toBeTruthy();
    expect(restaurer.mock.calls[0]?.[1]).toEqual({ seqAttendu: 7 });
  });

  it('base changée entre le choix et la confirmation : message du dépôt', async () => {
    poser();
    valider.mockResolvedValue(resumeOk);
    restaurer.mockImplementation(() => Promise.reject(new ErreurDepot('base_modifiee')));
    render(<Secours lire={lire} />);
    await choisir();
    fireEvent.click(await screen.findByRole('button', { name: 'Restaurer ce fichier…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, remplacer ma base par ce fichier' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'a changé dans un autre onglet',
    );
  });

  async function jusquAEchecInconnu() {
    poser();
    valider.mockResolvedValue(resumeOk);
    restaurer.mockImplementation(() => Promise.reject(new ErreurDepot('issue_inconnue')));
    render(<Secours lire={lire} />);
    await choisir();
    fireEvent.click(await screen.findByRole('button', { name: 'Restaurer ce fichier…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, remplacer ma base par ce fichier' }));
    await screen.findByRole('alert');
  }

  it('issue inconnue : bouton « Relire la base », plus de renvoi vers une vérification', async () => {
    await jusquAEchecInconnu();
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
    expect(screen.queryByText(/Vérifiez dans la base/)).toBeNull();
  });

  it('Relire la base : relire appelé, puis annonce en status', async () => {
    await jusquAEchecInconnu();
    const relire = vi.fn(async () => 'ok' as const);
    baseStore.setState({ relire });
    fireEvent.click(screen.getByRole('button', { name: 'Relire la base' }));
    const msg = await screen.findByText('Base relue : 2 801 lots.');
    expect(msg.getAttribute('role')).toBe('status');
    expect(relire).toHaveBeenCalledTimes(1);
  });

  it('Relire la base : repli annoncé en alerte, échec garde le bouton', async () => {
    await jusquAEchecInconnu();
    baseStore.setState({ relire: vi.fn(async () => 'repli' as const) });
    fireEvent.click(screen.getByRole('button', { name: 'Relire la base' }));
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(1));
    baseStore.setState({ relire: vi.fn(async () => 'echec' as const) });
    fireEvent.click(screen.getByRole('button', { name: 'Relire la base' }));
    expect(await screen.findByText(MESSAGES_DEPOT.injoignable)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
  });

  it('Relire la base : désactivé pendant la relecture et quand une écriture est en cours', async () => {
    await jusquAEchecInconnu();
    let fin: (r: 'ok') => void = () => {};
    baseStore.setState({
      relire: vi.fn(() => new Promise<'ok'>((res) => (fin = res))),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Relire la base' }));
    const bouton = (await screen.findByRole('button', {
      name: 'Relire la base',
    })) as HTMLButtonElement;
    expect(bouton.disabled).toBe(true);
    fin('ok');
    await screen.findByText(/Base relue/);
  });

  it('Relire la base : désactivé si une écriture est en cours', async () => {
    await jusquAEchecInconnu();
    baseStore.setState({ ecritureEnCours: 'reception' });
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'Relire la base' }) as HTMLButtonElement).disabled,
      ).toBe(true),
    );
  });

  it('écriture en cours dans l’onglet : choix de fichier désactivé', () => {
    poser();
    baseStore.setState({ ecritureEnCours: 'reception' });
    render(<Secours lire={lire} />);
    expect((document.querySelector('input[type="file"]') as HTMLInputElement).disabled).toBe(true);
  });

  it('assets indisponible : choix désactivé et raison', () => {
    poser(false);
    render(<Secours lire={lire} />);
    expect((document.querySelector('input[type="file"]') as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText(/lecture seule/)).toBeTruthy();
  });
});

describe('VersionsBase', () => {
  it('version en cours et 3 versions gardées', async () => {
    poser();
    render(<VersionsBase />);
    await waitFor(() => expect(screen.getByText(/Version en cours : n° 4/)).toBeTruthy());
    expect(
      screen.getAllByText(/enregistrée le 04\/12\/2026 à 10:32 \(enregistrement\)/),
    ).toHaveLength(3);
    expect(screen.getByText('Versions gardées : 3')).toBeTruthy();
  });

  it('base non prête', () => {
    render(<VersionsBase />);
    expect(screen.getByText("Votre base n'est pas encore ouverte.")).toBeTruthy();
  });
});

describe('Secours : restauration sans base relue (04.5 C9)', () => {
  const remplacerOrigine = baseStore.getState().remplacer;
  async function restaurerAvec(resultat: unknown) {
    poser();
    valider.mockResolvedValue(resumeOk);
    restaurer.mockResolvedValue(resultat);
    baseStore.setState({ remplacer: vi.fn() });
    render(<Secours lire={lire} />);
    await choisir();
    fireEvent.click(await screen.findByRole('button', { name: 'Restaurer ce fichier…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, remplacer ma base par ce fichier' }));
  }

  afterEach(() => {
    baseStore.setState({ remplacer: remplacerOrigine });
  });

  it('base non relue : « Base restaurée » et « Relire la base » proposé', async () => {
    await restaurerAvec({ version: { seq: 5 }, base: null });
    expect(await screen.findByText(/^Base restaurée/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
  });

  it('base relue : pas de « Relire la base » (inchangé)', async () => {
    await restaurerAvec({ version: { seq: 5 }, base: { classeurV2: { lots: new Array(3) } } });
    expect(await screen.findByText('Base restaurée : 3 lots.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Relire la base' })).toBeNull();
  });
});
