// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { FicheReception, StatutFiche } from '../../base/reception';
import { CODE_LOT_ABSENT_APRES_RETOUR } from '../../base/enregistrerFiche';
import { baseStore } from '../../store/baseStore';
import { receptionStore } from '../../store/receptionStore';
import type { ReceptionEtat } from '../../store/receptionStore';
import { useUiStore } from '../../store/uiStore';
import { EcranReception } from './EcranReception';
import { MESSAGE_FORMAT_ANCIEN } from '../../domaine/xlsx/erreurs';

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
    statut: 'pret',
    messageErreur: null,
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
  baseStore.setState({ etat: { statut: 'chargement' } });
  useUiStore.getState().fermerFiche();
});

const CLASSES_BOUTON = ['btn', 'btn-secondaire', 'lien-bouton', 'fiche-ligne'];

function attendreClassesBouton(container: HTMLElement): void {
  const boutons = Array.from(container.querySelectorAll('button'));
  expect(boutons.length).toBeGreaterThan(0);
  for (const b of boutons) {
    const ok = CLASSES_BOUTON.some((c) => b.classList.contains(c));
    expect(ok, `bouton sans classe de bouton : « ${b.textContent ?? ''} »`).toBe(true);
  }
}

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
    expect(screen.getByRole('button', { name: '← File' })).toBeTruthy();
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

describe('AjoutPhotos', () => {
  let ajouterPhotos: ReceptionEtat['ajouterPhotos'] & ReturnType<typeof vi.fn>;
  const photo = (nom: string) => new File(['x'], nom, { type: 'image/jpeg' });

  beforeEach(() => {
    ajouterPhotos = vi.fn(async () => ({ ajoutees: 1, refus: [] })) as typeof ajouterPhotos;
  });

  it('deux champs : capture sans multiple, fichiers multiples, formats limités', () => {
    poser({ ajouterPhotos });
    render(<EcranReception />);
    const capture = screen.getByTestId('champ-capture') as HTMLInputElement;
    const fichiers = screen.getByTestId('champ-fichiers') as HTMLInputElement;
    expect(capture.getAttribute('capture')).toBe('environment');
    expect(capture.multiple).toBe(false);
    expect(fichiers.multiple).toBe(true);
    expect(capture.accept).toBe('image/jpeg,image/png,image/webp');
    expect(fichiers.accept).toBe('image/jpeg,image/png,image/webp');
  });

  it('12 photos choisies d’un coup : ajouterPhotos reçoit les 12, sans plafond', async () => {
    poser({ ajouterPhotos });
    render(<EcranReception />);
    const files = Array.from({ length: 12 }, (_, i) => photo(`p${i}.jpg`));
    fireEvent.change(screen.getByTestId('champ-fichiers'), { target: { files } });
    await waitFor(() => expect(ajouterPhotos).toHaveBeenCalledTimes(1));
    expect(ajouterPhotos.mock.calls[0]![0]).toHaveLength(12);
  });

  it('dépôt de fichiers sur la zone', async () => {
    poser({ ajouterPhotos });
    const { container } = render(<EcranReception />);
    const zone = container.querySelector('.reception-zone-depot')!;
    fireEvent.drop(zone, { dataTransfer: { files: [photo('a.jpg'), photo('b.png')] } });
    await waitFor(() => expect(ajouterPhotos).toHaveBeenCalledTimes(1));
    expect(ajouterPhotos.mock.calls[0]![0]).toHaveLength(2);
  });

  it('occupé pendant l’ajout, puis refus rendus un par un', async () => {
    let fin: (v: { ajoutees: number; refus: { nom: string; message: string }[] }) => void = () =>
      undefined;
    ajouterPhotos = vi.fn(
      () =>
        new Promise<{ ajoutees: number; refus: { nom: string; message: string }[] }>((resolve) => {
          fin = resolve;
        }),
    );
    poser({ ajouterPhotos });
    const { container } = render(<EcranReception />);
    fireEvent.change(screen.getByTestId('champ-capture'), { target: { files: [photo('a.heic')] } });
    expect(await screen.findByText('Préparation des photos…')).toBeTruthy();
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Photographier une fiche' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fin({
      ajoutees: 0,
      refus: [
        {
          nom: 'a.heic',
          message: 'Cette photo est au format HEIC. Reprenez la photo depuis l’application.',
        },
        { nom: 'b.gif', message: 'Ce fichier n’est pas une photo.' },
      ],
    });
    expect(await screen.findByText(/a\.heic : Cette photo est au format HEIC/)).toBeTruthy();
    expect(screen.getByText(/b\.gif : Ce fichier/)).toBeTruthy();
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain('b.gif');
  });

  it('le champ est vidé après chaque ajout', async () => {
    poser({ ajouterPhotos });
    render(<EcranReception />);
    const champ = screen.getByTestId('champ-capture') as HTMLInputElement;
    const valeur = vi.spyOn(champ, 'value', 'set');
    fireEvent.change(champ, { target: { files: [photo('a.jpg')] } });
    await waitFor(() => expect(ajouterPhotos).toHaveBeenCalled());
    expect(valeur).toHaveBeenCalledWith('');
  });

  it('ajout indisponible : champs désactivés, raison visible, dépôt sans effet', () => {
    poser({
      ajouterPhotos,
      disponibilites: {
        ...DISPO,
        ajoutPhoto: { permis: false, raison: 'Le stockage est indisponible.' },
      },
    });
    const { container } = render(<EcranReception />);
    expect((screen.getByTestId('champ-capture') as HTMLInputElement).disabled).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Choisir des photos' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getByText('Le stockage est indisponible.')).toBeTruthy();
    fireEvent.drop(container.querySelector('.reception-zone-depot')!, {
      dataTransfer: { files: [photo('a.jpg')] },
    });
    expect(ajouterPhotos).not.toHaveBeenCalled();
  });
});

describe('EcranReception, boutons', () => {
  it('chaque bouton de la file porte une classe de bouton', () => {
    poser({ fiches: [fiche('f1', 'a_lire'), fiche('f2', 'a_valider')] });
    const rendu = render(<EcranReception />);
    attendreClassesBouton(rendu.container);
    rendu.unmount();
    poser({ fiches: [] });
    const vide = render(<EcranReception />);
    attendreClassesBouton(vide.container);
  });
});

describe('EcranReception : file illisible et chargement (04.5 C1 C6)', () => {
  it('file illisible : alerte, « Réessayer » relance la lecture, jamais l’invitation vide', () => {
    const reessayerFile = vi.fn(async () => undefined);
    poser({
      statut: 'erreur',
      messageErreur: "La file de réception n'a pas pu être relue.",
      reessayerFile,
      disponibilites: {
        ...DISPO,
        ajoutPhoto: { permis: false, raison: 'Vos fiches en cours n’ont pas pu être lues.' },
      },
    });
    const { container } = render(<EcranReception />);
    const alertes = screen.getAllByRole('alert').map((a) => a.textContent ?? '');
    expect(alertes.some((t) => t.includes("Vos fiches en cours n'ont pas pu être lues."))).toBe(
      true,
    );
    expect(screen.queryByText('ce que deviendra votre fiche')).toBeNull();
    expect(screen.queryByText(/LOT 26 _ _ _ _/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(reessayerFile).toHaveBeenCalledTimes(1);
    attendreClassesBouton(container);
  });

  it('base en chargement : « Chargement de votre base… », rien sur le stockage', () => {
    baseStore.setState({ etat: { statut: 'chargement' } });
    poser({ statut: 'inactif' });
    render(<EcranReception />);
    expect(screen.getByRole('status').textContent).toContain('Chargement de votre base…');
    expect(document.body.textContent ?? '').not.toMatch(/stockage/);
    expect(screen.queryByText('ce que deviendra votre fiche')).toBeNull();
  });

  it('base en erreur : son message en alerte', () => {
    baseStore.setState({ etat: { statut: 'erreur', code: 'injoignable', message: 'M' } });
    poser({ statut: 'inactif' });
    render(<EcranReception />);
    expect(screen.getByRole('alert').textContent).toContain('M');
    expect(screen.queryByText('ce que deviendra votre fiche')).toBeNull();
  });

  it('ancien format : la raison est au bandeau, l’écran dit seulement quand les fiches viendront', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'format_ancien', message: MESSAGE_FORMAT_ANCIEN },
    });
    poser({ statut: 'inactif' });
    render(<EcranReception />);
    expect(screen.getByText("Vos fiches s'afficheront ici une fois la base ouverte.")).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(MESSAGE_FORMAT_ANCIEN)).toBeNull();
  });
});

describe('EcranReception : fiche remise à valider après un retour de version (04.5 C2)', () => {
  it('la file annonce le retour de version, pas « Lecture impossible »', () => {
    poser({
      fiches: [fiche('f1', 'a_valider', { erreurLecture: CODE_LOT_ABSENT_APRES_RETOUR })],
    });
    render(<EcranReception />);
    expect(
      screen.getByText('Lot retiré par un retour de version : à valider à nouveau'),
    ).toBeTruthy();
    expect(screen.queryByText(/Lecture impossible/)).toBeNull();
  });
});
