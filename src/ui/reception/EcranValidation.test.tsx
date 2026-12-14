// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { FicheReception, StatutFiche } from '../../base/reception';
import { MESSAGE_NUMERO_PRIS, type IssueEnregistrement } from '../../base/enregistrerFiche';
import {
  CODE_LOT_ABSENT_APRES_RETOUR,
  MESSAGE_LOT_ABSENT_APRES_RETOUR,
} from '../../base/enregistrerFiche';
import { baseStore } from '../../store/baseStore';
import type { ResultatReception } from '../../domaine/controles/controlerReception';
import type { Probleme } from '../../domaine/controles/types';
import { saisieDepuisLecture } from '../../domaine/fiche-papier/versSaisie';
import type { ChampsLus } from '../../domaine/fiche-papier/schemaLecture';
import { receptionStore } from '../../store/receptionStore';
import type { ReceptionEtat } from '../../store/receptionStore';
import { useUiStore } from '../../store/uiStore';
import { etatPretV2, classeurV2 } from '../../../tests/fabriques/baseDeTestV2';
import { EcranValidation } from './EcranValidation';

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
  statut: StatutFiche = 'a_valider',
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
      textes: { espece: 'Acacia', numeroLot: '261504', dateReception: '21/11/2026' },
      origineNumero: 'lu',
      horsListe: [],
    },
    journal: null,
    resultat: null,
    ...extra,
  } as FicheReception;
}

const controle = (problemes: Probleme[] = []): ResultatReception => ({
  valeurs: { stock: {}, tests: [] },
  problemes,
  pret: !problemes.some((p) => p.gravite === 'erreur'),
  numeroLot: '261504',
  numeroPropose: '264905',
  identifiant: null,
});

let valider: ReturnType<typeof vi.fn>;
let rejeter: ReturnType<typeof vi.fn>;
let relire: ReturnType<typeof vi.fn>;
let modifierSaisie: ReturnType<typeof vi.fn>;

function poser(etat: Partial<ReceptionEtat>): void {
  receptionStore.setState({
    fiches: [],
    indices: {},
    enregistrementEnCours: null,
    lectureEnCours: false,
    nonSauvegardees: new Set(),
    disponibilites: DISPO,
    valider,
    rejeter,
    relire,
    modifierSaisie,
    controler: () => controle(),
    ...etat,
  } as Partial<ReceptionEtat>);
}

const CLASSES_BOUTON = ['btn', 'btn-secondaire', 'lien-bouton', 'fiche-ligne'];

// Un bouton sans classe prend le style du navigateur : illisible en thème sombre.
function attendreClassesBouton(container: HTMLElement): void {
  const boutons = Array.from(container.querySelectorAll('button'));
  expect(boutons.length).toBeGreaterThan(0);
  for (const b of boutons) {
    const ok = CLASSES_BOUTON.some((c) => b.classList.contains(c));
    expect(ok, `bouton sans classe de bouton : « ${b.textContent ?? ''} »`).toBe(true);
  }
}

const refusee = (
  code: 'numero_change' | 'lignes_epuisees' | 'cellule_non_vide' | 'deja_traitee',
  message: string,
  numeroPropose?: string,
): IssueEnregistrement => ({
  type: 'refusee',
  code,
  message,
  fiche: fiche('f1'),
  ...(numeroPropose !== undefined ? { numeroPropose } : {}),
});

beforeEach(() => {
  valider = vi.fn(async () => refusee('lignes_epuisees', 'Toutes les lignes sont remplies.'));
  rejeter = vi.fn(async () => undefined);
  relire = vi.fn(async () => undefined);
  modifierSaisie = vi.fn();
  baseStore.setState({ etat: etatPretV2(classeurV2([])) });
  localStorage.setItem('siras.bulle-ocre-vue', '1');
  useUiStore.getState().fermerFiche();
});

afterEach(() => {
  cleanup();
  receptionStore.setState({ fiches: [], indices: {} });
  useUiStore.getState().fermerFiche();
});

describe('EcranValidation', () => {
  it("l'en-tête n'a qu'un bouton de retour", () => {
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    expect(screen.getAllByRole('button', { name: /File|Retour à la file/ })).toHaveLength(1);
    expect(screen.getByRole('button', { name: '← File' })).toBeTruthy();
  });

  it('position, champs à vérifier dépliés, champs sûrs repliés, aucun enregistrement sans clic', () => {
    poser({
      fiches: [fiche('f1'), fiche('f2')],
      indices: { f1: { numeroLot: { confiance: 'a_verifier', brut: '261S04' } } },
    });
    render(<EcranValidation ficheId="f1" />);
    expect(screen.getByText('Fiche 1/2')).toBeTruthy();
    // D-09 : le numéro douteux compte avec les six champs toujours à vérifier (masses, sacs, graines par gramme, remarques, stockage).
    expect(screen.getByText('7 champs à vérifier')).toBeTruthy();
    expect(screen.getByText('lu : « 261S04 »')).toBeTruthy();
    expect(screen.getByText(/champs sûrs \(déplier\)/)).toBeTruthy();
    expect(valider).not.toHaveBeenCalled();
  });

  it('D-09 : masses, numéro et champs libres dépliés même sûrs', () => {
    const sur = { confiance: 'sur' as const, brut: 'x' };
    const indices = Object.fromEntries(
      [
        'espece',
        'numeroLot',
        'dateReception',
        'commune',
        'site',
        'client',
        'collecteur',
        'masseBrute',
        'masseBruteUnite',
        'masseTriee',
        'masseTrieeUnite',
        'nombreSacs',
        'remarques',
        'dateComptage',
        'grainesParGramme',
        'dateGermination',
        'tauxGermination',
        'lieuStockage',
      ].map((c) => [c, sur]),
    );
    poser({ fiches: [fiche('f1')], indices: { f1: indices } as never });
    render(<EcranValidation ficheId="f1" />);
    const replie = document.querySelector('details.validation-sur') as HTMLElement;
    expect(replie).toBeTruthy();
    for (const l of [
      'N° de lot',
      'Masse brute (g)',
      'Masse triée (g)',
      'Remarques',
      'Lieu de stockage',
    ]) {
      expect(screen.getByLabelText(l)).toBeTruthy();
      expect(within(replie).queryByLabelText(l)).toBeNull();
    }
    for (const l of ['Espèce', 'Date de réception']) {
      expect(within(replie).getByLabelText(l)).toBeTruthy();
    }
    expect(screen.getByText('7 champs à vérifier')).toBeTruthy();
  });

  it('D-09 : numéro proposé (sans indice) reste hors du repli', () => {
    poser({
      fiches: [fiche('f1')],
      indices: { f1: { espece: { confiance: 'sur', brut: 'Acacia' } } },
    });
    render(<EcranValidation ficheId="f1" />);
    const replie = document.querySelector('details.validation-sur') as HTMLElement;
    expect(replie).toBeTruthy();
    expect(within(replie).queryByLabelText('N° de lot')).toBeNull();
    expect(screen.getByLabelText('N° de lot')).toBeTruthy();
  });

  it('saisie manuelle : pas de photo, tous les champs dépliés', () => {
    poser({ fiches: [fiche('f1', 'a_valider', { source: 'manuelle', photo: null })] });
    render(<EcranValidation ficheId="f1" />);
    expect(screen.queryByAltText('Photo de la fiche de réception')).toBeNull();
    expect(screen.queryByText(/champs sûrs/)).toBeNull();
    expect(screen.getByLabelText('Espèce')).toBeTruthy();
    expect(screen.queryByText(/non enregistré dans l'Excel/)).toBeNull();
  });

  it("D-15 : groupes dans l'ordre, aides, plus de mention « non enregistré »", () => {
    poser({ fiches: [fiche('f1', 'a_valider', { source: 'manuelle', photo: null })] });
    const { container } = render(<EcranValidation ficheId="f1" />);
    const titres = Array.from(container.querySelectorAll('.validation-groupe h3')).map(
      (h) => h.textContent,
    );
    expect(titres).toEqual(['Identification', 'Collecte', 'Masses', 'Qualité', 'Remarques']);
    const collecte = Array.from(
      container.querySelectorAll('.validation-groupe')[1]!.querySelectorAll('[data-champ]'),
    ).map((c) => c.getAttribute('data-champ'));
    expect(collecte).toEqual([
      'commune',
      'site',
      'collecteur',
      'client',
      'nombreSacs',
      'lieuStockage',
    ]);
    expect(
      screen.getByText("Laissez vide si le lot n'est pas encore trié : il sera À trier."),
    ).toBeTruthy();
    expect(
      screen.getByText('Comptage et germination deviendront le premier test du lot.'),
    ).toBeTruthy();
    expect(container.textContent).not.toContain("non enregistré dans l'Excel");
  });

  it('Garder mon texte est propre à chaque liste : commune, site et lieu de stockage', () => {
    const candidats = (champ: 'commune' | 'site' | 'lieuStockage'): Probleme => ({
      champ,
      gravite: 'avertissement',
      code: 'hors_liste',
      message: 'Inconnu',
      candidats: ['Proche'],
    });
    poser({
      fiches: [
        fiche('f1', 'a_valider', {
          source: 'manuelle',
          photo: null,
          saisie: {
            textes: { commune: 'Xx', site: 'Yy', lieuStockage: 'Zz' },
            origineNumero: 'saisi',
            horsListe: [],
          },
        } as Partial<FicheReception>),
      ],
      controler: () =>
        controle([candidats('commune'), candidats('site'), candidats('lieuStockage')]),
    });
    const { container } = render(<EcranValidation ficheId="f1" />);
    const garder = (champ: string) =>
      within(container.querySelector(`[data-champ="${champ}"]`) as HTMLElement).getByRole(
        'button',
        { name: 'Garder mon texte' },
      );
    fireEvent.click(garder('commune'));
    expect(modifierSaisie.mock.calls.at(-1)?.[1].horsListe).toEqual(['commune']);
    fireEvent.click(garder('lieuStockage'));
    expect(modifierSaisie.mock.calls.at(-1)?.[1].horsListe).toEqual(['lieuStockage']);
  });

  it('modifier le site retire seulement « site » de horsListe', () => {
    poser({
      fiches: [
        fiche('f1', 'a_valider', {
          source: 'manuelle',
          photo: null,
          saisie: {
            textes: { commune: 'Xx', site: 'Yy' },
            origineNumero: 'saisi',
            horsListe: ['commune', 'site'],
          },
        } as Partial<FicheReception>),
      ],
    });
    render(<EcranValidation ficheId="f1" />);
    fireEvent.change(screen.getByLabelText('Site'), { target: { value: 'Autre' } });
    expect(modifierSaisie.mock.calls.at(-1)?.[1].horsListe).toEqual(['commune']);
  });

  describe('étiquette en construction', () => {
    const avecTextes = (textes: Record<string, string>) =>
      poser({
        fiches: [
          fiche('f1', 'a_valider', {
            source: 'manuelle',
            photo: null,
            saisie: { textes, origineNumero: 'saisi', horsListe: [] },
          } as Partial<FicheReception>),
        ],
      });

    it('masse triée vide : tampon À TRIER, commune · site et masse brute', () => {
      avecTextes({
        espece: 'Acacia',
        commune: 'Aa',
        site: 'Bb',
        masseBrute: '4 200',
        masseBruteUnite: 'g',
      });
      const { container } = render(<EcranValidation ficheId="f1" />);
      expect(container.querySelector('.etiquette .tampon')?.textContent).toBe('À TRIER');
      const detail = container.querySelector('.etiquette-detail')?.textContent ?? '';
      expect(detail).toContain('Aa · Bb');
      expect(detail).toContain('4 200 g brut');
    });

    it('masse triée saisie : plus de tampon, ligne de masse triée', () => {
      avecTextes({ espece: 'Acacia', masseTriee: '1 850', masseTrieeUnite: 'g' });
      const { container } = render(<EcranValidation ficheId="f1" />);
      expect(container.querySelector('.etiquette .tampon')).toBeNull();
      expect(container.querySelector('.etiquette')?.textContent).toContain('Masse triée 1 850 g');
    });
  });

  it('toucher un champ cadre la photo', () => {
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    const style = () => screen.getByAltText('Photo de la fiche de réception').getAttribute('style');
    const avant = style();
    fireEvent.focus(screen.getByLabelText('Masse brute (g)'));
    expect(style()).not.toBe(avant);
  });

  it('une modification passe par modifierSaisie', () => {
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    fireEvent.change(screen.getByLabelText('Espèce'), { target: { value: 'Acacia spirorbis' } });
    expect(modifierSaisie).toHaveBeenCalledTimes(1);
    expect(modifierSaisie.mock.calls[0]?.[1].textes.espece).toBe('Acacia spirorbis');
  });

  it('valider désactivé avec la raison tant que le contrôle a des erreurs', () => {
    const erreur: Probleme = {
      champ: 'espece',
      gravite: 'erreur',
      code: 'x',
      message: 'Obligatoire',
    };
    poser({ fiches: [fiche('f1')], controler: () => controle([erreur]) });
    render(<EcranValidation ficheId="f1" />);
    const bouton = screen.getByRole('button', { name: 'Valider et ajouter au stock' });
    expect((bouton as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('1 erreur à corriger avant de valider.')).toBeTruthy();
  });

  it('valider désactivé quand l’enregistrement n’est pas permis', () => {
    poser({
      fiches: [fiche('f1')],
      disponibilites: {
        ...DISPO,
        enregistrement: { permis: false, raison: 'Base en lecture seule.' },
      },
    });
    render(<EcranValidation ficheId="f1" />);
    expect(
      (screen.getByRole('button', { name: 'Valider et ajouter au stock' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(screen.getByText('Base en lecture seule.')).toBeTruthy();
  });

  it('pendant l’enregistrement : bouton occupé, pas d’affichage optimiste', () => {
    poser({ fiches: [fiche('f1')], enregistrementEnCours: 'f1' });
    render(<EcranValidation ficheId="f1" />);
    const bouton = screen.getByRole('button', { name: 'Enregistrement…' }) as HTMLButtonElement;
    expect(bouton.disabled).toBe(true);
    expect(screen.queryByText(/ajouté/)).toBeNull();
  });

  it('issue enregistrée : message, fiche du lot et passage à la fiche suivante', async () => {
    valider = vi.fn(async () => ({
      type: 'enregistree' as const,
      fiche: fiche('f1', 'enregistree'),
      base: {} as never,
      numeroLot: '264904',
      ligne: 12,
      photoAttachee: true,
    }));
    poser({ fiches: [fiche('f1'), fiche('f2')] });
    render(<EcranValidation ficheId="f1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Valider et ajouter au stock' }));
    await waitFor(() => expect(useUiStore.getState().ficheOuverte).toBe('f2'));
    expect(valider).toHaveBeenCalledTimes(1);
  });

  it('dernière fiche enregistrée : message et lien vers la fiche du lot', async () => {
    const ouvrirLot = vi.spyOn(useUiStore.getState(), 'ouvrirLot');
    valider = vi.fn(async () => {
      receptionStore.setState({ fiches: [fiche('f1', 'enregistree')] });
      return {
        type: 'enregistree' as const,
        fiche: fiche('f1', 'enregistree'),
        base: {} as never,
        numeroLot: '264904',
        ligne: 12,
        photoAttachee: true,
      };
    });
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Valider et ajouter au stock' }));
    await screen.findByText(/Lot 264904 ajouté/);
    fireEvent.click(screen.getAllByRole('button', { name: 'Voir la fiche du lot' })[0] as Element);
    expect(useUiStore.getState().ligneLot).toBe(12);
    ouvrirLot.mockRestore();
  });

  it.each([
    ['lignes_epuisees', 'Toutes les lignes sont remplies.'],
    ['cellule_non_vide', 'La cellule B2803 contient déjà une valeur.'],
    [
      'deja_traitee',
      'Cette fiche a déjà été enregistrée depuis un autre appareil. La base va être relue.',
    ],
  ] as const)('refus %s : message précis, fiche ouverte', async (code, message) => {
    valider = vi.fn(async () => refusee(code, message));
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Valider et ajouter au stock' }));
    expect((await screen.findByRole('alert')).textContent).toContain(message);
    expect(screen.getByLabelText('Espèce')).toBeTruthy();
  });

  it('numéro changé : bouton « Utiliser 264905 » applique le numéro', async () => {
    valider = vi.fn(async () =>
      refusee('numero_change', 'Le numéro 261504 existe déjà.', '264905'),
    );
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Valider et ajouter au stock' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Utiliser 264905' }));
    expect(modifierSaisie.mock.calls.at(-1)?.[1].textes.numeroLot).toBe('264905');
  });

  it('rejeter demande confirmation avant d’agir', async () => {
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Rejeter' }));
    expect(rejeter).not.toHaveBeenCalled();
    expect(
      screen.getByText('Rejeter cette fiche ? Elle ne sera pas ajoutée au stock.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Rejeter la fiche' }));
    await waitFor(() => expect(rejeter).toHaveBeenCalledWith('f1'));
  });

  it('erreur de lecture : bandeau, photo gardée, relire avec confirmation', () => {
    poser({ fiches: [fiche('f1', 'a_valider', { erreurLecture: 'schema_invalide' })] });
    render(<EcranValidation ficheId="f1" />);
    expect(
      screen.getByText(
        "Claude n'a pas pu lire cette fiche : saisissez-la à la main. La photo est conservée.",
      ),
    ).toBeTruthy();
    expect(screen.getByAltText('Photo de la fiche de réception')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Relire' }));
    expect(relire).not.toHaveBeenCalled();
    expect(screen.getByText('Relire consomme votre quota Claude.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Relire quand même' }));
    expect(relire).toHaveBeenCalledWith('f1');
  });

  it('chaque bouton porte une classe de bouton (fiche lue, lecture impossible, introuvable, enregistrée)', () => {
    // a. fiche lue, avec candidats, action de problème, bulle et confirmation
    localStorage.removeItem('siras.bulle-ocre-vue');
    poser({
      fiches: [fiche('f1')],
      indices: { f1: { numeroLot: { confiance: 'a_verifier', brut: '261S04' } } },
      controler: () =>
        controle([
          {
            champ: 'espece',
            gravite: 'avertissement',
            code: 'hors_liste',
            message: 'Espèce inconnue',
            candidats: ['Acacia spirorbis'],
          } as Probleme,
          {
            champ: 'masseTriee',
            gravite: 'avertissement',
            code: 'unite',
            message: 'Unité douteuse',
            action: { libelle: 'Mettre en g', valeur: '1250' },
          } as Probleme,
        ]),
    });
    let rendu = render(<EcranValidation ficheId="f1" />);
    expect(screen.getByRole('button', { name: 'Compris' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Masquer la photo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mettre en g' })).toBeTruthy();
    attendreClassesBouton(rendu.container);
    fireEvent.click(screen.getByRole('button', { name: 'Rejeter' }));
    attendreClassesBouton(rendu.container);
    rendu.unmount();

    // b. lecture impossible
    poser({ fiches: [fiche('f1', 'a_valider', { erreurLecture: 'schema_invalide' })] });
    rendu = render(<EcranValidation ficheId="f1" />);
    attendreClassesBouton(rendu.container);
    fireEvent.click(screen.getByRole('button', { name: 'Relire' }));
    expect(screen.getByRole('button', { name: 'Relire quand même' })).toBeTruthy();
    attendreClassesBouton(rendu.container);
    rendu.unmount();

    // c. introuvable
    poser({ fiches: [] });
    rendu = render(<EcranValidation ficheId="absente" />);
    expect(screen.getByRole('button', { name: 'Retour à la file' })).toBeTruthy();
    attendreClassesBouton(rendu.container);
    rendu.unmount();

    // d. fiche enregistrée
    poser({ fiches: [fiche('f1', 'enregistree')] });
    rendu = render(<EcranValidation ficheId="f1" />);
    attendreClassesBouton(rendu.container);
    rendu.unmount();
  });

  describe.each([
    ['lecture impossible', { erreurLecture: 'schema_invalide' }],
    ['saisie manuelle', { source: 'manuelle', photo: null, erreurLecture: 'manuelle' }],
  ] as const)('sans lecture de Claude : %s', (_nom, extra) => {
    it('aucun champ sûr ni à vérifier, tous les champs dépliés, seuls les contrôles parlent', () => {
      localStorage.removeItem('siras.bulle-ocre-vue');
      poser({
        fiches: [
          fiche('f1', 'a_valider', {
            ...extra,
            saisie: { textes: { espece: 'Acacia' }, origineNumero: 'saisi', horsListe: [] },
          } as Partial<FicheReception>),
        ],
        controler: () =>
          controle([
            {
              champ: 'collecteur',
              gravite: 'erreur',
              code: 'obligatoire',
              message: 'Collecteur obligatoire',
            } as Probleme,
          ]),
      });
      const { container } = render(<EcranValidation ficheId="f1" />);
      expect(screen.queryByText(/champs? sûrs?/)).toBeNull();
      expect(container.querySelector('details')).toBeNull();
      expect(screen.queryByText(/à vérifier/)).toBeNull();
      expect(screen.getByLabelText('Remarques')).toBeTruthy();
      expect(screen.getByLabelText('Lieu de stockage')).toBeTruthy();
      expect(screen.getByLabelText('Taux de germination (%)')).toBeTruthy();
      expect(container.querySelectorAll('.champ-verifier').length).toBe(0);
      expect(
        container.querySelector('[data-champ="collecteur"]')!.classList.contains('champ-erreur'),
      ).toBe(true);
      for (const c of container.querySelectorAll('[data-champ]')) {
        if (c.getAttribute('data-champ') === 'collecteur') continue;
        expect(c.classList.contains('champ-erreur')).toBe(false);
        expect(c.classList.contains('champ-verifier')).toBe(false);
      }
      if (!('source' in extra)) {
        expect(screen.getByAltText('Photo de la fiche de réception')).toBeTruthy();
        expect(
          screen.getByText(
            "Claude n'a pas pu lire cette fiche : saisissez-la à la main. La photo est conservée.",
          ),
        ).toBeTruthy();
      }
    });
  });

  it('bulle unique à la première ouverture', () => {
    localStorage.removeItem('siras.bulle-ocre-vue');
    poser({
      fiches: [fiche('f1')],
      indices: { f1: { espece: { confiance: 'illisible', brut: null } } },
    });
    render(<EcranValidation ficheId="f1" />);
    expect(screen.getByText('Les champs en ocre sont à vérifier')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Compris' }));
    expect(screen.queryByText('Les champs en ocre sont à vérifier')).toBeNull();
  });

  describe('fiche à l’issue incertaine (D-05)', () => {
    let verifier: ReturnType<typeof vi.fn>;
    const poserIncertaine = (): void => {
      verifier = vi.fn(async () => ({ statut: 'enregistree', numeroLot: '265304', ligne: 12 }));
      poser({
        fiches: [fiche('f1', 'enregistrement')],
        verifierDansLaBase: verifier,
      } as Partial<ReceptionEtat>);
    };

    it('bandeau, Valider et Rejeter désactivés avec leur raison', () => {
      poserIncertaine();
      const { container } = render(<EcranValidation ficheId="f1" />);
      expect(screen.getByRole('alert').textContent).toContain(
        "L'enregistrement de cette fiche n'a pas pu être confirmé",
      );
      const valider = screen.getByRole('button', { name: 'Valider et ajouter au stock' });
      const rejeter = screen.getByRole('button', { name: 'Rejeter' });
      expect((valider as HTMLButtonElement).disabled).toBe(true);
      expect((rejeter as HTMLButtonElement).disabled).toBe(true);
      expect(valider.getAttribute('aria-describedby')).toBe('raison-valider');
      expect(document.getElementById('raison-valider')?.textContent).toBe(
        "Vérifiez d'abord dans la base.",
      );
      attendreClassesBouton(container);
    });

    it('lot retrouvé : verifierDansLaBase une fois, annonce et Voir la fiche du lot', async () => {
      poserIncertaine();
      render(<EcranValidation ficheId="f1" />);
      fireEvent.click(screen.getByRole('button', { name: 'Vérifier dans la base' }));
      expect(await screen.findByText(/Lot 265304 retrouvé dans la base/)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Voir la fiche du lot' })).toBeTruthy();
      expect(verifier).toHaveBeenCalledTimes(1);
      expect(verifier).toHaveBeenCalledWith('f1');
    });

    it('lot absent : message à valider à nouveau', async () => {
      poserIncertaine();
      receptionStore.setState({
        verifierDansLaBase: vi.fn(async () => ({ statut: 'a_valider' })),
      } as Partial<ReceptionEtat>);
      render(<EcranValidation ficheId="f1" />);
      fireEvent.click(screen.getByRole('button', { name: 'Vérifier dans la base' }));
      const msg = await screen.findByText(/Le lot n'est pas dans la base/);
      expect(msg.getAttribute('role')).toBe('status');
    });

    it('numéro pris par un autre lot : message en alerte', async () => {
      poserIncertaine();
      receptionStore.setState({
        verifierDansLaBase: vi.fn(async () => ({
          statut: 'a_valider',
          message: MESSAGE_NUMERO_PRIS,
        })),
      } as Partial<ReceptionEtat>);
      render(<EcranValidation ficheId="f1" />);
      fireEvent.click(screen.getByRole('button', { name: 'Vérifier dans la base' }));
      const msg = await screen.findByText(MESSAGE_NUMERO_PRIS);
      expect(msg.getAttribute('role')).toBe('alert');
      expect(screen.queryByText(/Le lot n'est pas dans la base/)).toBeNull();
    });

    it('issue incertaine : message en alerte ; bouton occupé pendant l’appel', async () => {
      poserIncertaine();
      let fin: (v: unknown) => void = () => undefined;
      receptionStore.setState({
        verifierDansLaBase: vi.fn(() => new Promise((r) => (fin = r))),
      } as Partial<ReceptionEtat>);
      render(<EcranValidation ficheId="f1" />);
      const bouton = screen.getByRole('button', { name: 'Vérifier dans la base' });
      fireEvent.click(bouton);
      await waitFor(() => expect(bouton.getAttribute('aria-busy')).toBe('true'));
      expect((bouton as HTMLButtonElement).disabled).toBe(true);
      fin({ statut: 'incertaine', message: 'Base injoignable.' });
      const msg = await screen.findByText('Base injoignable.');
      expect(msg.getAttribute('role')).toBe('alert');
    });

    it('enregistrement en cours pour cette fiche : affichage habituel', () => {
      poser({ fiches: [fiche('f1', 'enregistrement')], enregistrementEnCours: 'f1' });
      render(<EcranValidation ficheId="f1" />);
      expect(screen.queryByRole('button', { name: 'Vérifier dans la base' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Enregistrement…' })).toBeTruthy();
    });
  });
});

describe('EcranValidation : fiche verrouillée (D-04)', () => {
  const tousActifs = (actif: boolean): void => {
    const champs = screen.getAllByRole('textbox') as HTMLInputElement[];
    expect(champs.length).toBeGreaterThan(0);
    for (const c of champs) expect(c.disabled).toBe(!actif);
  };

  it('pendant l’enregistrement : champs, Rejeter et Valider désactivés', () => {
    poser({ fiches: [fiche('f1')], enregistrementEnCours: 'f1' });
    render(<EcranValidation ficheId="f1" />);
    tousActifs(false);
    expect((screen.getByRole('button', { name: 'Rejeter' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('fiche « enregistrement » à vérifier : champs et Rejeter désactivés', () => {
    poser({ fiches: [fiche('f1', 'enregistrement')] });
    render(<EcranValidation ficheId="f1" />);
    tousActifs(false);
    expect((screen.getByRole('button', { name: 'Rejeter' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('hors enregistrement : champs et Rejeter actifs', () => {
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    tousActifs(true);
    expect((screen.getByRole('button', { name: 'Rejeter' }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });
});

describe('EcranValidation : Relire verrouillé', () => {
  it('pendant l’enregistrement, Relire est désactivé', () => {
    poser({
      fiches: [fiche('f1', 'a_valider', { erreurLecture: 'schema_invalide' })],
      enregistrementEnCours: 'f1',
    });
    render(<EcranValidation ficheId="f1" />);
    expect((screen.getByRole('button', { name: 'Relire' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});

describe('EcranValidation : champ absent de la lecture (04.3 D-05, DS-04)', () => {
  const ch = (v: string) => ({ brut: v, valeur: v, confiance: 'sur' as const });
  const complete = (): ChampsLus => ({
    numero_lot: ch('264903'),
    espece: ch('Espèce test'),
    date_reception: { brut: '10/12/26', valeur: '10/12/2026', confiance: 'sur' },
    commune: ch('Commune test'),
    site: ch('Site test'),
    client: ch('Client test'),
    collecteur: ch('Collecteur test'),
    masse_brute: { brut: '2,5', valeur: '2.5', confiance: 'sur' },
    masse_brute_unite: ch('kg'),
    masse_triee: { brut: '1,25', valeur: '1.25', confiance: 'sur' },
    masse_triee_unite: ch('kg'),
    nombre_sacs: ch('3'),
    remarques: ch('Note test'),
    date_comptage: { brut: '11/12/26', valeur: '11/12/2026', confiance: 'sur' },
    resultat_comptage: ch('120'),
    date_germination: { brut: '12/12/26', valeur: '12/12/2026', confiance: 'sur' },
    resultat_germination: ch('85'),
    lieu_stockage: ch('Étagère test'),
  });

  it('sans client ni collecteur : ils sont hors du repli et comptés à vérifier', () => {
    const sans = complete();
    delete sans.client;
    delete sans.collecteur;
    const { indices } = saisieDepuisLecture(sans);
    poser({ fiches: [fiche('f1')], indices: { f1: indices } });
    render(<EcranValidation ficheId="f1" />);
    const replie = document.querySelector('details.validation-sur') as HTMLElement;
    expect(replie).toBeTruthy();
    for (const l of ['Client', 'Collecteur']) {
      expect(screen.getByLabelText(l)).toBeTruthy();
      expect(within(replie).queryByLabelText(l)).toBeNull();
    }
    expect(screen.getByText('9 champs à vérifier')).toBeTruthy();
  });

  it('lecture complète : client et collecteur restent dans le repli', () => {
    const { indices } = saisieDepuisLecture(complete());
    poser({ fiches: [fiche('f1')], indices: { f1: indices } });
    render(<EcranValidation ficheId="f1" />);
    const replie = document.querySelector('details.validation-sur') as HTMLElement;
    for (const l of ['Client', 'Collecteur']) {
      expect(within(replie).getByLabelText(l)).toBeTruthy();
    }
    expect(screen.getByText('7 champs à vérifier')).toBeTruthy();
  });
});

describe('EcranValidation : enregistré mais base à relire (04.5 C3)', () => {
  const enregistreeSansBase = (apres?: () => void) =>
    vi.fn(async () => {
      apres?.();
      return {
        type: 'enregistree' as const,
        fiche: fiche('f1', 'enregistree'),
        base: null,
        numeroLot: '264904',
        ligne: 12,
        photoAttachee: true,
      };
    });

  afterEach(() => {
    baseStore.setState({ baseARelire: false, ecritureEnCours: null });
  });

  it('base à relire : « Lot enregistré. Relisez la base », Relire la base, pas de Voir la fiche du lot', async () => {
    valider = enregistreeSansBase(() => baseStore.setState({ baseARelire: true }));
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Valider et ajouter au stock' }));
    const statut = await screen.findByText("Lot enregistré. Relisez la base pour l'afficher.");
    expect(statut.closest('[role="status"]')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Voir la fiche du lot' })).toBeNull();
    expect(screen.queryByText(/Ce lot n'existe plus/)).toBeNull();
  });

  it('base à jour : Voir la fiche du lot reste proposé', async () => {
    valider = enregistreeSansBase();
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Valider et ajouter au stock' }));
    await screen.findByText(/Lot 264904 ajouté/);
    expect(screen.getByRole('button', { name: 'Voir la fiche du lot' })).toBeTruthy();
    expect(screen.queryByText("Lot enregistré. Relisez la base pour l'afficher.")).toBeNull();
  });

  it('fiche enregistrée à relire : pas de Voir la fiche du lot, il revient une fois la base relue', async () => {
    valider = enregistreeSansBase(() => {
      baseStore.setState({ baseARelire: true });
      receptionStore.setState({ fiches: [fiche('f1', 'enregistree')] });
    });
    poser({ fiches: [fiche('f1')] });
    render(<EcranValidation ficheId="f1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Valider et ajouter au stock' }));
    await screen.findByText('Fiche enregistrée.');
    expect(screen.getByText("Lot enregistré. Relisez la base pour l'afficher.")).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Voir la fiche du lot' })).toBeNull();
    act(() => baseStore.setState({ baseARelire: false }));
    expect(screen.getAllByRole('button', { name: 'Voir la fiche du lot' }).length).toBeGreaterThan(
      0,
    );
  });
});

describe('EcranValidation : fiche remise à valider après un retour de version (04.5 C2)', () => {
  it('message du retour de version en alerte, sans le bandeau de lecture impossible', () => {
    poser({ fiches: [fiche('f1', 'a_valider', { erreurLecture: CODE_LOT_ABSENT_APRES_RETOUR })] });
    render(<EcranValidation ficheId="f1" />);
    const alertes = screen.getAllByRole('alert').map((a) => a.textContent ?? '');
    expect(alertes.some((t) => t.includes(MESSAGE_LOT_ABSENT_APRES_RETOUR))).toBe(true);
    expect(screen.queryByText(/Claude n'a pas pu lire cette fiche/)).toBeNull();
  });
});
