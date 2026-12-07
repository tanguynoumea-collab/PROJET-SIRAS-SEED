// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { FicheReception, StatutFiche } from '../../base/reception';
import { receptionStore } from '../../store/receptionStore';
import type { ReceptionEtat } from '../../store/receptionStore';
import { useUiStore } from '../../store/uiStore';
import { EcranReception } from './EcranReception';

const OUI = { permis: true, raison: null };
const DISPO = {
  ajoutPhoto: OUI,
  lecture: OUI,
  enregistrement: OUI,
  saisieManuelle: OUI,
  niveauComplexe: OUI,
};

function fiche(
  id: string,
  statut: StatutFiche,
  extra: Partial<FicheReception> = {},
): FicheReception {
  return {
    schema: 1,
    id,
    statut,
    source: 'photo',
    creeLe: '2026-12-07T08:00:0' + id.slice(-1) + 'Z',
    majLe: '2026-12-07T08:00:00Z',
    photo: { assetId: 'asset-' + id, largeur: 10, hauteur: 10, octets: 10 },
    lecture: null,
    erreurLecture: null,
    saisie: {
      textes: { espece: 'ASI', dateReception: '21/11/2026' },
      origineNumero: 'saisi',
      horsListe: [],
    },
    journal: null,
    resultat: null,
    ...extra,
  } as FicheReception;
}

let lireFichesRestantes: ReturnType<typeof vi.fn>;
let arreter: ReturnType<typeof vi.fn>;
let creerFicheManuelle: ReturnType<typeof vi.fn>;

function poser(etat: Partial<ReceptionEtat>): void {
  receptionStore.setState({
    fiches: [],
    arret: null,
    lectureEnCours: false,
    enLecture: null,
    nonSauvegardees: new Set(),
    disponibilites: DISPO,
    lireFichesRestantes,
    arreter,
    creerFicheManuelle,
    controler: () => null,
    ...etat,
  } as Partial<ReceptionEtat>);
}

beforeEach(() => {
  lireFichesRestantes = vi.fn(async () => undefined);
  arreter = vi.fn();
  creerFicheManuelle = vi.fn(async () => 'nouvelle');
  useUiStore.getState().fermerFiche();
});

afterEach(() => {
  cleanup();
  receptionStore.setState({ fiches: [], arret: null, lectureEnCours: false, enLecture: null });
  useUiStore.getState().fermerFiche();
});

describe('EcranReception, file vide', () => {
  it('montre le bouton photo, le lien, le dépôt, l’étiquette fantôme et l’astuce', () => {
    poser({});
    render(<EcranReception />);
    expect(screen.getByRole('button', { name: 'Photographier une fiche' })).toBeTruthy();
    expect(screen.getByText('Choisir des photos')).toBeTruthy();
    expect(screen.getByText('ou glissez des photos')).toBeTruthy();
    expect(screen.getByText('ce que deviendra votre fiche')).toBeTruthy();
    expect(screen.getByText(/LOT 26 _ _ _ _/)).toBeTruthy();
    expect(screen.getByText(/Cadrez la fiche entière/)).toBeTruthy();
  });

  it('aucun appel de lecture au montage', () => {
    poser({});
    render(<EcranReception />);
    expect(lireFichesRestantes).not.toHaveBeenCalled();
  });

  it('« Saisir à la main » crée une fiche sans photo et l’ouvre', async () => {
    poser({});
    render(<EcranReception />);
    fireEvent.click(screen.getByRole('button', { name: 'Saisir à la main' }));
    await waitFor(() => expect(useUiStore.getState().ficheOuverte).toBe('nouvelle'));
  });
});

describe('EcranReception, file en cours', () => {
  const quatre = [
    fiche('f1', 'a_valider'),
    fiche('f2', 'a_lire'),
    fiche('f3', 'enregistree', {
      resultat: {
        numeroLot: '264702',
        ligne: 2,
        seqBase: 1,
        enregistreLe: 'x',
        photoAttachee: true,
      },
    }),
    fiche('f4', 'a_lire'),
  ];

  it('titre, ordre, fiche enregistrée repliée', () => {
    poser({ fiches: [quatre[0]!, quatre[1]!, quatre[3]!, quatre[2]!] });
    render(<EcranReception />);
    expect(screen.getByText('4 fiches · 1 à valider')).toBeTruthy();
    expect(screen.getByText('Enregistrées (1)')).toBeTruthy();
    expect(screen.getAllByText('En attente')).toHaveLength(2);
    const details = document.querySelector('details');
    expect(details?.hasAttribute('open')).toBe(false);
    expect(details?.textContent).toContain('Lot 264702');
  });

  it('compte les champs douteux hors info', () => {
    poser({
      fiches: [quatre[0]!],
      controler: () =>
        ({
          problemes: [
            { champ: 'numeroLot', gravite: 'avertissement', code: 'a', message: 'a' },
            { champ: 'espece', gravite: 'erreur', code: 'b', message: 'b' },
            { champ: 'site', gravite: 'info', code: 'c', message: 'c' },
          ],
        }) as never,
    });
    render(<EcranReception />);
    expect(screen.getByLabelText('2 à vérifier')).toBeTruthy();
  });

  it('un clic sur une fiche à valider l’ouvre', () => {
    poser({ fiches: [quatre[0]!] });
    render(<EcranReception />);
    fireEvent.click(screen.getByRole('button', { name: /À valider/ }));
    expect(useUiStore.getState().ficheOuverte).toBe('f1');
  });

  it('une fiche ouverte rend la validation', () => {
    poser({ fiches: [quatre[0]!] });
    useUiStore.getState().ouvrirFiche('f1');
    render(<EcranReception />);
    expect(screen.getByRole('button', { name: 'Retour à la file' })).toBeTruthy();
  });

  it('plafonne la lecture à 10 par clic et lance sur clic seulement', () => {
    const douze = Array.from({ length: 12 }, (_, i) =>
      fiche('g' + String(i % 10), 'a_lire', { id: 'g' + i }),
    );
    poser({ fiches: douze });
    render(<EcranReception />);
    expect(lireFichesRestantes).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Lire les 10 fiches restantes' }));
    expect(lireFichesRestantes).toHaveBeenCalledTimes(1);
  });

  it('2 fiches à lire : « Lire les 2 fiches restantes »', () => {
    poser({ fiches: [quatre[1]!, quatre[3]!] });
    render(<EcranReception />);
    expect(screen.getByRole('button', { name: 'Lire les 2 fiches restantes' })).toBeTruthy();
  });

  it('pendant la lecture : « Lecture… » aria-busy et « Arrêter »', () => {
    poser({ fiches: [quatre[1]!, quatre[3]!], lectureEnCours: true, enLecture: 'f2' });
    render(<EcranReception />);
    expect(screen.getByText(/Lecture…/).closest('[aria-busy]')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Lire les/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Arrêter' }));
    expect(arreter).toHaveBeenCalledTimes(1);
  });

  it('quota : message, bouton de saisie, aucun réessai', () => {
    poser({
      fiches: [quatre[1]!],
      arret: { raison: 'quota', message: 'quota technique' },
    });
    render(<EcranReception />);
    expect(screen.getByRole('alert').textContent).toContain(
      'Claude ne peut plus lire pour l’instant. Saisir à la main ?',
    );
    expect(screen.getAllByRole('button', { name: 'Saisir à la main' })).toHaveLength(1);
    expect(lireFichesRestantes).not.toHaveBeenCalled();
  });

  it('autre arrêt : son message', () => {
    poser({ fiches: [quatre[1]!], arret: { raison: 'session', message: 'Session expirée.' } });
    render(<EcranReception />);
    expect(screen.getByRole('alert').textContent).toContain('Session expirée.');
  });

  it('erreur de lecture : saisie à la main, photo conservée', () => {
    poser({ fiches: [fiche('f1', 'a_valider', { erreurLecture: 'schema_invalide' })] });
    render(<EcranReception />);
    expect(screen.getByText('Lecture impossible : saisie à la main, photo conservée')).toBeTruthy();
  });

  it('lecture indisponible : bouton désactivé avec sa raison', () => {
    poser({
      fiches: [quatre[1]!],
      disponibilites: {
        ...DISPO,
        lecture: { permis: false, raison: 'La lecture n’est pas disponible.' },
      },
    });
    render(<EcranReception />);
    const bouton = screen.getByRole('button', {
      name: 'Lire la fiche restante',
    }) as HTMLButtonElement;
    expect(bouton.disabled).toBe(true);
    expect(bouton.getAttribute('aria-describedby')).toBe('raison-lecture');
    expect(document.getElementById('raison-lecture')?.textContent).toContain('pas disponible');
    expect(screen.getByRole('button', { name: 'Saisir à la main' })).toBeTruthy();
  });

  it('fiche non sauvegardée signalée', () => {
    poser({ fiches: [quatre[0]!], nonSauvegardees: new Set(['f1']) });
    render(<EcranReception />);
    expect(screen.getByText('non sauvegardée')).toBeTruthy();
  });
});
