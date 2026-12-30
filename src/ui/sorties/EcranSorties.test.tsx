// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { enregistrerMouvement, MESSAGE_MOUVEMENT_DEPLACE } from '../../base/enregistrerMouvement';
import type { IssueMouvement } from '../../base/enregistrerMouvement';
import { MESSAGES_DEPOT } from '../../base/erreurs';
import { serieDuJourLocal } from '../../domaine/dates/serie';
import { MESSAGE_FORMAT_ANCIEN } from '../../domaine/xlsx/erreurs';
import { baseStore } from '../../store/baseStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { classeurV2, etatPretV2, lotV2, mouvementV2 } from '../../../tests/fabriques/baseDeTestV2';
import { EcranSorties } from './EcranSorties';

vi.mock('../../base/enregistrerMouvement', async (original) => ({
  ...(await original<typeof import('../../base/enregistrerMouvement')>()),
  enregistrerMouvement: vi.fn(),
}));
const { enregistrerMouvement: enregistrerReel } = await vi.importActual<
  typeof import('../../base/enregistrerMouvement')
>('../../base/enregistrerMouvement');
const relireBaseInitial = sortiesStore.getState().relireBase;

const CLASSES_BOUTON = ['btn', 'btn-secondaire', 'lien-bouton', 'fiche-ligne'];
function attendreClassesBouton(container: HTMLElement): void {
  for (const b of Array.from(container.querySelectorAll('button'))) {
    const ok = CLASSES_BOUTON.some((c) => b.classList.contains(c));
    expect(ok, `bouton sans classe de bouton : « ${b.textContent ?? ''} »`).toBe(true);
  }
}

const MAINTENANT = new Date(2026, 11, 7, 9, 0);

// Lots fictifs : 2 Disponible (500 g), 3 À trier (brut 1 000 g), 4 Épuisé, 5 Éliminé, 6 Masse inconnue.
const DISPONIBLE = 'EXA-250002';
const A_TRIER = 'EXA-250003';
const EPUISE = 'EXA-250004';
const ELIMINE = 'EXA-250005';
const INCONNU = 'EXA-250006';

function poserBase(): void {
  const c = classeurV2(
    [
      lotV2(2),
      lotV2(3, { masseTrieeG: null }),
      lotV2(4),
      lotV2(5, { cloture: 'Éliminé' }),
      lotV2(6, { masseTrieeG: null, masseBruteG: null }),
    ],
    [mouvementV2(2, { identifiant: EPUISE, masseG: 500 })],
  );
  baseStore.setState({ etat: etatPretV2(c) });
}

function saisir(id: string, valeur: string): void {
  fireEvent.change(document.getElementById(id) as HTMLInputElement, { target: { value: valeur } });
}

function bouton(nom: string): HTMLButtonElement {
  return screen.getByRole('button', { name: nom }) as HTMLButtonElement;
}

const champ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;

let valider: ReturnType<typeof vi.fn<() => Promise<null>>>;

beforeEach(() => {
  poserBase();
  valider = vi.fn(() => Promise.resolve(null));
  sortiesStore.getState().demarrer({ plateforme: {} as never, horloge: () => MAINTENANT });
  sortiesStore.getState().reinitialiser();
  sortiesStore.setState({
    valider,
    permission: () => ({ permis: true, raison: null }),
    enregistrementEnCours: null,
    bloqueJusquaRelecture: false,
    messageIncertain: null,
    dernierResultat: null,
  });
  useUiStore.setState({
    ecran: 'sorties',
    ligneLot: null,
    ficheOuverte: null,
    typeMouvementDemande: null,
  });
});
afterEach(() => {
  cleanup();
  baseStore.setState({ etat: { statut: 'chargement' } });
});

describe('EcranSorties : Nouveau mouvement', () => {
  it('montre le sous-titre, les deux cartes et la date du jour', () => {
    render(<EcranSorties />);
    expect(
      screen.getByText('Sorties, semis, ventes, éliminations et ajustements du stock.'),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Nouveau mouvement' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Derniers mouvements' })).toBeTruthy();
    expect((champ('sortie-date') as HTMLInputElement).value).toBe('2026-12-07');
  });

  it('le Type vient avant la Date et la Masse, Sortie chantier par défaut', () => {
    render(<EcranSorties />);
    const type = champ('sortie-type') as HTMLSelectElement;
    const apres = (autre: HTMLElement): boolean =>
      (type.compareDocumentPosition(autre) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(apres(champ('sortie-date'))).toBe(true);
    expect(apres(champ('sortie-masse'))).toBe(true);
    expect(type.value).toBe('sortie chantier');
    expect(Array.from(type.options).map((o) => [o.value, o.textContent])).toEqual([
      ['sortie chantier', 'Sortie chantier'],
      ['semis pépinière', 'Semis pépinière'],
      ['vente', 'Vente'],
      ['élimination', 'Élimination'],
      ["ajustement d'inventaire", "Ajustement d'inventaire"],
    ]);
  });

  it('lot Disponible : pastille, restant, aucune case de brut', () => {
    const { container } = render(<EcranSorties />);
    saisir('sortie-lot', DISPONIBLE);
    const etat = container.querySelector('.sortie-etat-lot') as HTMLElement;
    expect(within(etat).getByText('Disponible')).toBeTruthy();
    expect(etat.textContent).toMatch(/restant 500\sg/);
    expect(screen.queryByLabelText(/Sortie de brut/)).toBeNull();
  });

  it('lot À trier : pastille, masse brute, case et aide ; sans la case, refus parlant', () => {
    const { container } = render(<EcranSorties />);
    saisir('sortie-lot', A_TRIER);
    saisir('sortie-masse', '10');
    saisir('sortie-destination', 'Chantier X');
    const etat = container.querySelector('.sortie-etat-lot') as HTMLElement;
    expect(within(etat).getByText('À trier')).toBeTruthy();
    expect(etat.textContent).toMatch(/masse brute 1\s000\sg/);
    expect(screen.getByLabelText('Sortie de brut (exception)')).toBeTruthy();
    expect(
      screen.getByText("Ce lot n'est pas encore trié : la masse sortira de la masse brute."),
    ).toBeTruthy();
    const alerte = within(container).getAllByRole('alert')[0] as HTMLElement;
    expect(alerte.textContent).toBe(
      "Ce lot n'est pas encore trié : enregistrez le tri, ou cochez Sortie de brut",
    );
    expect(bouton('Enregistrer le mouvement').disabled).toBe(true);
    expect(screen.getByText('Complétez les champs signalés ci-dessus.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Sortie de brut (exception)'));
    expect(bouton('Enregistrer le mouvement').disabled).toBe(false);
    fireEvent.click(bouton('Enregistrer le mouvement'));
    expect(valider).toHaveBeenCalledTimes(1);
    attendreClassesBouton(container);
  });

  it('lot Épuisé, clôturé ou à masse inconnue : refus qui dit pourquoi', () => {
    render(<EcranSorties />);
    saisir('sortie-masse', '10');
    saisir('sortie-destination', 'Chantier X');
    saisir('sortie-lot', EPUISE);
    expect(screen.getByText('Ce lot est épuisé : aucune sortie possible')).toBeTruthy();
    saisir('sortie-lot', ELIMINE);
    expect(screen.getByText('Ce lot est clôturé (Éliminé) : aucune sortie possible')).toBeTruthy();
    saisir('sortie-lot', INCONNU);
    expect(
      screen.getByText("Ce lot n'a aucune masse enregistrée : aucune sortie possible"),
    ).toBeTruthy();
    expect(bouton('Enregistrer le mouvement').disabled).toBe(true);
  });

  it('masse supérieure au restant : erreur bloquante avec le restant', () => {
    render(<EcranSorties />);
    saisir('sortie-lot', DISPONIBLE);
    saisir('sortie-masse', '800');
    saisir('sortie-destination', 'Chantier X');
    expect(screen.getByText('Stock insuffisant : il reste 500 g.')).toBeTruthy();
    expect(bouton('Enregistrer le mouvement').disabled).toBe(true);
  });

  it('lot introuvable : « Aucun lot … »', () => {
    render(<EcranSorties />);
    saisir('sortie-lot', 'ZZZ-999999');
    expect(screen.getByText('Aucun lot ZZZ-999999. Vérifier le numéro ?')).toBeTruthy();
  });

  it('Ajustement : Sens, Motif et aide, sans Destination', () => {
    render(<EcranSorties />);
    fireEvent.change(champ('sortie-type'), { target: { value: "ajustement d'inventaire" } });
    expect(screen.getByText('Sens')).toBeTruthy();
    expect(screen.getByLabelText('en moins')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('en plus'));
    expect(sortiesStore.getState().formulaire.sens).toBe('en plus');
    expect(champ('sortie-motif')).toBeTruthy();
    expect(
      screen.getByText(
        'La masse triée enregistrée ne se modifie pas ; un ajustement garde la trace de la correction.',
      ),
    ).toBeTruthy();
    expect(document.getElementById('sortie-destination')).toBeNull();
  });

  it('Élimination : Motif en liste', () => {
    render(<EcranSorties />);
    fireEvent.change(champ('sortie-type'), { target: { value: 'élimination' } });
    const motif = champ('sortie-motif') as HTMLSelectElement;
    expect(motif.tagName).toBe('SELECT');
    expect(Array.from(motif.options).map((o) => o.value)).toContain('Graines immatures');
    expect(document.getElementById('sortie-destination')).toBeNull();
  });

  it('arrivée par « Corriger la masse » : lot prérempli et Type Ajustement', () => {
    useUiStore.setState({ ligneLot: 4, typeMouvementDemande: "ajustement d'inventaire" });
    render(<EcranSorties />);
    expect((champ('sortie-lot') as HTMLInputElement).value).toBe(EPUISE);
    expect((champ('sortie-type') as HTMLSelectElement).value).toBe("ajustement d'inventaire");
    expect(screen.getByText('Sens')).toBeTruthy();
  });

  it('propose au plus 6 suggestions et pose l’identifiant au clic', () => {
    const { container } = render(<EcranSorties />);
    saisir('sortie-lot', 'EXA');
    const suggestions = container.querySelectorAll('.sortie-suggestion');
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(6);
    fireEvent.click(suggestions[0] as HTMLElement);
    expect((champ('sortie-lot') as HTMLInputElement).value).toMatch(/^EXA-2500/);
    expect(container.querySelectorAll('.sortie-suggestion').length).toBe(0);
  });

  it('destination hors liste : case de confirmation qui active le bouton', () => {
    render(<EcranSorties />);
    saisir('sortie-lot', DISPONIBLE);
    saisir('sortie-masse', '10');
    saisir('sortie-destination', 'Marché');
    expect(bouton('Enregistrer le mouvement').disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('Écrire « Marché » telle quelle, hors liste'));
    expect(bouton('Enregistrer le mouvement').disabled).toBe(false);
  });

  it('mouvement en double : avertissement, case de confirmation et bouton désactivé avec sa raison (07.1 D-03)', () => {
    const base = classeurV2([lotV2(2)], []);
    const destination = base.listes.destinations[0]!;
    const existant = classeurV2(
      [lotV2(2)],
      [
        mouvementV2(3, {
          identifiant: DISPONIBLE,
          date: serieDuJourLocal(MAINTENANT),
          masseG: 10,
          destination,
        }),
      ],
    );
    baseStore.setState({ etat: etatPretV2(existant) });
    render(<EcranSorties />);
    saisir('sortie-lot', DISPONIBLE);
    saisir('sortie-masse', '10');
    saisir('sortie-destination', destination);
    expect(screen.getByText(/Un mouvement identique existe déjà/)).toBeTruthy();
    expect(bouton('Enregistrer le mouvement').disabled).toBe(true);
    expect(screen.getByText('Confirmez le mouvement en double ci-dessus.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Enregistrer quand même ce second mouvement'));
    expect(bouton('Enregistrer le mouvement').disabled).toBe(false);
  });

  it('succès : message, Voir la fiche du lot et Nouveau mouvement', () => {
    sortiesStore.setState({
      dernierResultat: {
        type: 'succes',
        message: 'Mouvement enregistré (Sortie chantier) : − 10 g pour le lot EXA-250002.',
        identifiant: DISPONIBLE,
        ligneMouvement: 3,
      },
    });
    const { container } = render(<EcranSorties />);
    expect(
      screen.getByText('Mouvement enregistré (Sortie chantier) : − 10 g pour le lot EXA-250002.'),
    ).toBeTruthy();
    fireEvent.click(bouton('Voir la fiche du lot'));
    expect(useUiStore.getState().ecran).toBe('stock');
    expect(useUiStore.getState().ligneLot).toBe(2);
    attendreClassesBouton(container);
  });

  it('blocage jusqu’à relecture : message, Relire la base, enregistrement désactivé avec sa raison', () => {
    const relire = vi.fn(() => Promise.resolve('ok' as const));
    sortiesStore.setState({
      bloqueJusquaRelecture: true,
      messageIncertain: 'Résultat incertain.',
      relireBase: relire,
    });
    render(<EcranSorties />);
    expect(screen.getByText('Résultat incertain.')).toBeTruthy();
    expect(bouton('Enregistrer le mouvement').disabled).toBe(true);
    expect(screen.getByText('Relisez la base avant de continuer.')).toBeTruthy();
    fireEvent.click(bouton('Relire la base'));
    expect(relire).toHaveBeenCalledTimes(1);
  });

  it('blocage jusqu’à relecture : Relire la base grisé pendant une écriture (07.1 D-05)', () => {
    sortiesStore.setState({ bloqueJusquaRelecture: true, messageIncertain: 'Résultat incertain.' });
    baseStore.setState({ ecritureEnCours: 'reception' });
    render(<EcranSorties />);
    expect(bouton('Relire la base').disabled).toBe(true);
    cleanup();
    baseStore.setState({ ecritureEnCours: null });
    render(<EcranSorties />);
    expect(bouton('Relire la base').disabled).toBe(false);
  });

  it('permission refusée : formulaire désactivé avec la raison, jamais muet', () => {
    sortiesStore.setState({
      permission: () => ({ permis: false, raison: 'Espace en lecture seule.' }),
    });
    render(<EcranSorties />);
    expect(screen.getAllByText('Espace en lecture seule.').length).toBeGreaterThan(0);
    expect((champ('sortie-masse') as HTMLInputElement).disabled).toBe(true);
    expect(bouton('Enregistrer le mouvement').disabled).toBe(true);
  });

  it('enregistrement en cours : bouton occupé « Enregistrement… »', () => {
    sortiesStore.setState({ enregistrementEnCours: 'sortie' });
    render(<EcranSorties />);
    expect(bouton('Enregistrement…').disabled).toBe(true);
  });
});

describe('EcranSorties : annonces accessibles (DR1-B1)', () => {
  function idsDistincts(container: HTMLElement): void {
    const ids = Array.from(container.querySelectorAll('[id]')).map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of Array.from(container.querySelectorAll('[aria-describedby]'))) {
      for (const id of (e.getAttribute('aria-describedby') ?? '').split(' ')) {
        expect(document.getElementById(id), `id cité absent : ${id}`).not.toBeNull();
      }
    }
  }

  it('formulaire vide : champs en erreur reliés à leur message, autres champs neutres', () => {
    const { container } = render(<EcranSorties />);
    for (const nom of ['lot', 'masse', 'destination']) {
      const el = champ(`sortie-${nom}`);
      expect(el.getAttribute('aria-invalid')).toBe('true');
      expect(el.getAttribute('aria-describedby')).toBe(`sortie-${nom}-erreur`);
      expect(champ(`sortie-${nom}-erreur`).classList.contains('sortie-erreur')).toBe(true);
    }
    for (const nom of ['date', 'remarque']) {
      expect(champ(`sortie-${nom}`).hasAttribute('aria-invalid')).toBe(false);
      expect(champ(`sortie-${nom}`).hasAttribute('aria-describedby')).toBe(false);
    }
    idsDistincts(container);
  });

  it('lot reconnu : le champ Lot n’est plus en erreur', () => {
    render(<EcranSorties />);
    saisir('sortie-lot', DISPONIBLE);
    expect(champ('sortie-lot').hasAttribute('aria-invalid')).toBe(false);
    expect(champ('sortie-lot').hasAttribute('aria-describedby')).toBe(false);
  });

  it('stock insuffisant : Masse invalide et reliée au message', () => {
    const { container } = render(<EcranSorties />);
    saisir('sortie-lot', DISPONIBLE);
    saisir('sortie-masse', '800');
    saisir('sortie-destination', 'Chantier X');
    const masse = champ('sortie-masse');
    expect(masse.getAttribute('aria-invalid')).toBe('true');
    expect(champ('sortie-masse-erreur').textContent).toBe('Stock insuffisant : il reste 500 g.');
    idsDistincts(container);
  });

  it('région de statut permanente : succès annoncé dedans', () => {
    render(<EcranSorties />);
    expect(screen.getByRole('status').textContent).toBe('');
    sortiesStore.setState({
      dernierResultat: {
        type: 'succes',
        message: 'Mouvement annulé : 5 g remis au lot EXA-250002.',
        identifiant: DISPONIBLE,
        ligneMouvement: 3,
      },
    });
    return Promise.resolve().then(() => {
      expect(
        within(screen.getByRole('status')).getByText(
          'Mouvement annulé : 5 g remis au lot EXA-250002.',
        ),
      ).toBeTruthy();
    });
  });

  it('refus : annoncé en alerte, hors de la région de statut', () => {
    sortiesStore.setState({
      dernierResultat: { type: 'refus', message: 'Le lot a changé, relisez.' },
    });
    render(<EcranSorties />);
    const alertes = screen.getAllByRole('alert').map((a) => a.textContent ?? '');
    expect(alertes.some((t) => t.includes('Le lot a changé, relisez.'))).toBe(true);
    expect(within(screen.getByRole('status')).queryByText('Le lot a changé, relisez.')).toBeNull();
  });
});

describe('EcranSorties : base indisponible (D-13, D-22, D-23)', () => {
  const reessayerOrigine = baseStore.getState().reessayer;
  afterEach(() => {
    baseStore.setState({ reessayer: reessayerOrigine });
  });

  function sansContenu(): void {
    expect(screen.queryByRole('heading', { name: 'Nouveau mouvement' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Derniers mouvements' })).toBeNull();
    expect(document.getElementById('sortie-lot')).toBeNull();
  }

  it('base injoignable : alerte « Sorties » avec la raison et « Réessayer »', () => {
    const reessayer = vi.fn(async () => undefined);
    baseStore.setState({
      etat: { statut: 'erreur', code: 'injoignable', message: 'Base muette.' },
      reessayer,
    });
    render(<EcranSorties />);
    const alerte = screen.getByRole('alert', { name: 'Sorties' });
    expect(alerte.textContent).toContain('Base muette.');
    sansContenu();
    fireEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }));
    expect(reessayer).toHaveBeenCalledTimes(1);
  });

  it('base à l’ancien format : ce message seul, sans « Réessayer »', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'format_ancien', message: MESSAGE_FORMAT_ANCIEN },
    });
    const { container } = render(<EcranSorties />);
    expect(screen.getByRole('alert', { name: 'Sorties' }).textContent).toBe(MESSAGE_FORMAT_ANCIEN);
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
    expect(container.textContent).not.toContain('Votre base n’est pas encore ouverte');
    expect(container.textContent).not.toContain("Votre base n'est pas encore ouverte");
    sansContenu();
  });

  it('base en chargement : « Ouverture de votre base… », sans formulaire', () => {
    baseStore.setState({ etat: { statut: 'chargement' } });
    render(<EcranSorties />);
    expect(screen.getByText('Ouverture de votre base…')).toBeTruthy();
    sansContenu();
  });

  it('base de retour : le formulaire revient avec la saisie en cours', () => {
    const pret = baseStore.getState().etat;
    render(<EcranSorties />);
    saisir('sortie-lot', DISPONIBLE);
    saisir('sortie-masse', '10');
    act(() => {
      baseStore.setState({
        etat: { statut: 'erreur', code: 'injoignable', message: 'Base muette.' },
      });
    });
    sansContenu();
    act(() => {
      baseStore.setState({ etat: pret });
    });
    expect((champ('sortie-lot') as HTMLInputElement).value).toBe(DISPONIBLE);
    expect((champ('sortie-masse') as HTMLInputElement).value).toBe('10');
  });
});

describe('focus après une écriture (DR3-B2)', () => {
  const succes = {
    type: 'succes' as const,
    message: 'Mouvement annulé : 5 g remis au lot.',
    identifiant: DISPONIBLE,
    ligneMouvement: 3,
  };

  it('va au message après une annulation enregistrée, puis au lot avec « Nouveau mouvement »', () => {
    render(<EcranSorties />);
    act(() => sortiesStore.setState({ dernierResultat: succes }));
    expect(document.activeElement?.textContent).toContain(succes.message);
    const zone = document.activeElement as HTMLElement;
    fireEvent.click(within(zone).getByRole('button', { name: 'Nouveau mouvement' }));
    expect(document.activeElement).toBe(champ('sortie-lot'));
  });

  it('va au message après un refus', () => {
    render(<EcranSorties />);
    act(() => sortiesStore.setState({ dernierResultat: { type: 'refus', message: 'Refusé.' } }));
    expect(document.activeElement?.textContent).toContain('Refusé.');
  });

  it('ne prend pas le focus à l’ouverture de l’écran avec un ancien message', () => {
    sortiesStore.setState({ dernierResultat: succes });
    render(<EcranSorties />);
    expect(document.activeElement).toBe(document.body);
  });
});

describe('fin d’une annulation pendant une saisie (10.1 D-06, FIAB-204)', () => {
  const ANNULEE: IssueMouvement = {
    type: 'enregistree',
    base: null,
    ligne: 3,
    identifiant: EPUISE,
    masseG: -500,
    typeMouvement: 'sortie chantier',
    annulation: true,
    retrouveeApresCoupure: false,
  };
  const REFUSEE: IssueMouvement = {
    type: 'refusee',
    code: 'verrou_occupe',
    message: 'Base occupée.',
  };

  beforeEach(async () => {
    // Un test précédent change l'adresse ; l'événement arrive plus tard et rouvrirait un lot ici.
    await new Promise((r) => setTimeout(r, 0));
    useUiStore.setState({ ecran: 'sorties', ligneLot: null });
    baseStore.setState({ depot: {} as never, ecritureEnCours: null, baseARelire: false });
  });
  afterEach(() => {
    vi.mocked(enregistrerMouvement).mockReset();
    baseStore.setState({ depot: null, ecritureEnCours: null, baseARelire: false });
  });

  /** Annule le mouvement depuis l'historique, par le vrai store ; la fonction rendue le termine. */
  async function annulerDepuisHistorique(): Promise<(issue: IssueMouvement) => Promise<void>> {
    let finir!: (issue: IssueMouvement) => void;
    vi.mocked(enregistrerMouvement).mockReturnValue(
      new Promise<IssueMouvement>((resoudre) => (finir = resoudre)),
    );
    render(<EcranSorties />);
    fireEvent.click(bouton('Annuler'));
    await act(async () => {
      fireEvent.click(bouton("Confirmer l'annulation"));
    });
    expect(enregistrerMouvement).toHaveBeenCalledTimes(1);
    expect(bouton('Annulation…').disabled).toBe(true);
    return (issue) => act(async () => finir(issue));
  }

  it.each([
    ['enregistrée', ANNULEE, 'status', 'Mouvement annulé'],
    ['refusée', REFUSEE, 'alert', 'Base occupée.'],
  ] as const)(
    '%s : la masse en cours de frappe garde le focus',
    async (_nom, issue, role, message) => {
      const finir = await annulerDepuisHistorique();
      const masse = champ('sortie-masse') as HTMLInputElement;
      masse.focus();
      fireEvent.change(masse, { target: { value: '12' } });
      await finir(issue);
      expect(document.activeElement).toBe(masse);
      // La frappe suivante va là où est le focus.
      fireEvent.change(document.activeElement!, { target: { value: '125' } });
      expect(sortiesStore.getState().formulaire.masseTexte).toBe('125');
      expect(screen.getAllByRole(role).some((z) => z.textContent.includes(message))).toBe(true);
    },
  );

  it('une liste déroulante garde aussi le focus', async () => {
    const finir = await annulerDepuisHistorique();
    champ('sortie-type').focus();
    await finir(ANNULEE);
    expect(document.activeElement).toBe(champ('sortie-type'));
  });

  it('hors d’un champ : le focus va au message', async () => {
    const finir = await annulerDepuisHistorique();
    await finir(REFUSEE);
    expect(document.activeElement?.textContent).toContain('Base occupée.');
  });
});

describe('base réordonnée avant la confirmation d’une annulation (10.1 D-14)', () => {
  const enregistrer = vi.fn(() => Promise.reject(new Error('aucune écriture attendue')));
  const baseAvec = (masses: readonly [number, number]) =>
    etatPretV2(
      classeurV2(
        [lotV2(2)],
        masses.map((masseG, i) => mouvementV2(i + 2, { identifiant: DISPONIBLE, masseG })),
      ),
    );

  beforeEach(async () => {
    await new Promise((r) => setTimeout(r, 0));
    useUiStore.setState({ ecran: 'sorties', ligneLot: null });
    enregistrer.mockClear();
    vi.mocked(enregistrerMouvement).mockImplementation(enregistrerReel);
    baseStore.setState({
      etat: baseAvec([5, 7]),
      depot: { enregistrer } as never,
      ecritureEnCours: null,
      baseARelire: false,
    });
  });
  afterEach(() => {
    vi.mocked(enregistrerMouvement).mockReset();
    baseStore.setState({ depot: null, ecritureEnCours: null, baseARelire: false });
  });

  async function confirmerApresEchange(): Promise<void> {
    render(<EcranSorties />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Annuler' })[1] as HTMLElement);
    act(() => baseStore.setState({ etat: baseAvec([7, 5]) }));
    await act(async () => {
      fireEvent.click(bouton("Confirmer l'annulation"));
    });
  }

  it('rien n’est écrit et le refus le dit', async () => {
    await confirmerApresEchange();
    expect(enregistrerMouvement).toHaveBeenCalledTimes(1);
    const alertes = screen.getAllByRole('alert').map((e) => e.textContent ?? '');
    expect(alertes.some((t) => t.includes(MESSAGE_MOUVEMENT_DEPLACE))).toBe(true);
    expect(document.activeElement?.textContent).toContain(MESSAGE_MOUVEMENT_DEPLACE);
    expect(enregistrer).not.toHaveBeenCalled();
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    // La liste est à jour : les deux mouvements restent annulables.
    expect(screen.getAllByRole('button', { name: 'Annuler' })).toHaveLength(2);
  });
});

describe('« Relire la base » après une issue incertaine (10.1 D-07)', () => {
  it('dit qu’elle est en cours, puis son échec ; le bouton reste', async () => {
    let echouer!: (e: Error) => void;
    const charger = () => new Promise<never>((_, rejeter) => (echouer = rejeter));
    baseStore.setState({ depot: { charger } as never, ecritureEnCours: null });
    sortiesStore.setState({
      bloqueJusquaRelecture: true,
      messageIncertain: 'Résultat incertain.',
      relireBase: relireBaseInitial,
    });
    render(<EcranSorties />);
    const alertes = () => screen.getAllByRole('alert').map((a) => a.textContent);
    expect(alertes()).toContain('Résultat incertain.');
    await act(async () => {
      fireEvent.click(bouton('Relire la base'));
    });
    expect(screen.getByText('Relecture de votre base…').getAttribute('role')).toBe('status');
    expect(bouton('Relire la base').disabled).toBe(true);
    await act(async () => echouer(new Error('réseau')));
    expect(alertes()).toContain(MESSAGES_DEPOT.injoignable);
    expect(alertes()).toContain('Résultat incertain.');
    expect(bouton('Relire la base').disabled).toBe(false);
    expect(bouton('Enregistrer le mouvement').disabled).toBe(true);
    baseStore.setState({ depot: null });
  });
});
