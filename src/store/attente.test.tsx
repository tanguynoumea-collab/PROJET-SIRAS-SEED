// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BaseChargee } from '../base/types';
import type { AttributsEspece, LotV2 } from '../domaine/modele/typesV2';
import type { Plateforme } from '../plateforme/types';
import { classeurV2, etatPretV2, listesV2, lotV2 } from '../../tests/fabriques/baseDeTestV2';
import { attributsV2 } from '../../tests/fabriques/classeurV2';
import { useRaisonSortie, useRaisonVerrou, useRefusEnAttente } from './attente';
import { baseStore } from './baseStore';
import { especeStore, MESSAGE_A_VERIFIER } from './especeStore';
import { gesteStore, MESSAGE_LOT_DEPLACE } from './gesteStore';
import {
  MESSAGE_ATTENDRE_ECRITURE,
  MESSAGE_BASE_A_RELIRE,
  MESSAGE_REFUS_EN_ATTENTE,
} from './messages';
import { sortiesStore } from './sortiesStore';

const ALPHA = 'Exemplum montanum';
const BETA = 'Alia fictiva';
const LOT = 'EXA-250005';
const AUTRE_LOT = 'EXA-250006';
const VERROU = 'Un autre onglet enregistre.';
const COUPURE = 'La connexion a été interrompue.';

const especes = [attributsV2(2, ALPHA, { code: 'EXA' }), attributsV2(3, BETA, { code: 'ALF' })];
const lots = [lotV2(5, { identifiant: LOT }), lotV2(6, { identifiant: AUTRE_LOT })];

function base(l: LotV2[] = lots, e: AttributsEspece[] = especes, seq = 1): BaseChargee {
  const etat = etatPretV2(classeurV2(l, [], [], listesV2(), e));
  if (etat.statut !== 'pret') throw new Error('état prêt attendu');
  return { ...etat.base, seq, seqPointeur: seq };
}

const disponible = (nom: string) => ({ nom, statut: 'disponible' });
const plateforme = {
  capacites: {
    sample: disponible('sample'),
    assets: disponible('assets'),
    db: disponible('db'),
    downloads: disponible('downloads'),
  },
  limitesSample: null,
} as unknown as Plateforme;

beforeEach(() => {
  baseStore.setState({ etat: { statut: 'chargement' }, ecritureEnCours: null });
  baseStore.getState().remplacer(base());
  especeStore.getState().demarrer({ plateforme });
});
afterEach(() => {
  cleanup();
  especeStore.setState(especeStore.getInitialState(), true);
  gesteStore.setState(gesteStore.getInitialState(), true);
  sortiesStore.setState(sortiesStore.getInitialState(), true);
  baseStore.setState({ etat: { statut: 'chargement' }, ecritureEnCours: null });
});

const lire = () => renderHook(() => ({ refus: useRefusEnAttente(), raison: useRaisonVerrou() }));

function refuserEspece(message = VERROU): void {
  especeStore.getState().ouvrir(2);
  especeStore.setState({ dernierResultat: { type: 'refus', message, ligne: 2 } });
}
function refuserGeste(message = VERROU): void {
  gesteStore.getState().ouvrir('test', 5);
  gesteStore.setState({ dernierResultat: { type: 'refus', message, ligne: 5 } });
}

describe('useRefusEnAttente', () => {
  it('vide au repos, et pour une saisie ordinaire', () => {
    const { result } = lire();
    expect(result.current).toEqual({ refus: [], raison: null });
    act(() => especeStore.getState().ouvrir(2));
    act(() => gesteStore.getState().ouvrir('test', 5));
    expect(result.current).toEqual({ refus: [], raison: null });
  });

  it('espèce et geste refusés : l’espèce d’abord, chacun avec son nom', () => {
    const { result } = lire();
    act(() => refuserGeste());
    act(() => refuserEspece());
    const commun = { message: VERROU, incertaine: false, ficheDisparue: false };
    expect(result.current.refus).toEqual([
      { genre: 'espece', ligne: 2, nom: ALPHA, ...commun },
      { genre: 'geste', ligne: 5, nom: LOT, ...commun },
    ]);
  });

  it('issue incertaine : son message, même après un essai refusé localement', () => {
    const { result } = lire();
    act(() => {
      refuserEspece(MESSAGE_BASE_A_RELIRE);
      especeStore.setState({ bloqueJusquaRelecture: true, messageIncertain: COUPURE });
      refuserGeste(MESSAGE_BASE_A_RELIRE);
      gesteStore.setState({ bloqueJusquaRelecture: true, messageIncertain: COUPURE });
    });
    expect(result.current.refus).toMatchObject([
      { genre: 'espece', incertaine: true, message: COUPURE },
      { genre: 'geste', incertaine: true, message: COUPURE },
    ]);
  });

  it('base réordonnée : nom gardé, fiche disparue, message qui le dit', () => {
    const { result } = lire();
    act(() => refuserEspece());
    act(() => refuserGeste());
    act(() => {
      baseStore
        .getState()
        .remplacer(
          base(
            [lotV2(5, { identifiant: AUTRE_LOT }), lotV2(6, { identifiant: LOT })],
            [attributsV2(2, BETA, { code: 'ALF' }), attributsV2(3, ALPHA, { code: 'EXA' })],
            2,
          ),
        );
    });
    expect(result.current.refus).toMatchObject([
      { nom: ALPHA, ligne: 2, ficheDisparue: true, message: MESSAGE_A_VERIFIER },
      { nom: LOT, ligne: 5, ficheDisparue: true, message: MESSAGE_LOT_DEPLACE },
    ]);

    act(() => {
      especeStore.setState({ bloqueJusquaRelecture: true, messageIncertain: COUPURE });
      gesteStore.setState({ bloqueJusquaRelecture: true, messageIncertain: COUPURE });
    });
    expect(result.current.refus).toMatchObject([
      { ficheDisparue: true, message: COUPURE },
      { ficheDisparue: true, message: COUPURE },
    ]);
  });

  it.each([
    ['une ligne disparue', () => baseStore.getState().remplacer(base([], [], 2)), true],
    ['une base non prête', () => baseStore.setState({ etat: { statut: 'chargement' } }), false],
  ])('%s', (_, changer, disparue) => {
    const { result } = lire();
    act(() => refuserEspece());
    act(() => refuserGeste());
    act(() => {
      changer();
    });
    expect(result.current.refus).toMatchObject([
      { nom: ALPHA, ficheDisparue: disparue },
      { nom: LOT, ficheDisparue: disparue },
    ]);
  });

  it('un store qui écrit n’a rien en attente', () => {
    const { result } = lire();
    act(() => refuserEspece());
    act(() => refuserGeste());
    act(() => especeStore.setState({ enregistrementEnCours: true }));
    expect(result.current.refus.map((r) => r.genre)).toEqual(['geste']);
    act(() => gesteStore.setState({ enregistrementEnCours: true }));
    expect(result.current.refus).toEqual([]);
  });
});

describe('useRaisonVerrou', () => {
  it('une écriture, de n’importe quel store', () => {
    const { result } = lire();
    act(() => baseStore.setState({ ecritureEnCours: 'sortie' }));
    expect(result.current.raison).toBe(MESSAGE_ATTENDRE_ECRITURE);
    act(() => baseStore.setState({ ecritureEnCours: null }));
    expect(result.current.raison).toBeNull();
    // Le verrou est rendu un instant avant le résultat.
    for (const poser of [
      (enCours: boolean) => especeStore.setState({ enregistrementEnCours: enCours }),
      (enCours: boolean) => gesteStore.setState({ enregistrementEnCours: enCours }),
    ]) {
      act(() => poser(true));
      expect(result.current.raison).toBe(MESSAGE_ATTENDRE_ECRITURE);
      act(() => poser(false));
    }
    expect(result.current.raison).toBeNull();
  });

  it('un refus en attente ; l’incertitude passe avant, l’écriture avant tout', () => {
    const { result } = lire();
    act(() => refuserEspece());
    expect(result.current.raison).toBe(MESSAGE_REFUS_EN_ATTENTE);
    act(() => refuserGeste());
    act(() => gesteStore.setState({ bloqueJusquaRelecture: true, messageIncertain: COUPURE }));
    expect(result.current.raison).toBe(MESSAGE_BASE_A_RELIRE);
    act(() => baseStore.setState({ ecritureEnCours: 'reception' }));
    expect(result.current.raison).toBe(MESSAGE_ATTENDRE_ECRITURE);
  });
});

describe('une sortie refusée (10.1.1)', () => {
  const lireSortie = () =>
    renderHook(() => ({
      refus: useRefusEnAttente(),
      gestes: useRaisonVerrou(),
      sorties: useRaisonSortie(),
    }));
  const refuserSortie = (message = VERROU) =>
    sortiesStore.setState((s) => ({
      dernierResultat: { type: 'refus', message, lot: LOT },
      formulaire: { ...s.formulaire, lot: LOT },
    }));

  it('attend avec son lot, et ne bloque que les sorties', () => {
    const { result } = lireSortie();
    expect(result.current).toEqual({ refus: [], gestes: null, sorties: null });
    act(() => refuserSortie());
    expect(result.current).toEqual({
      refus: [
        {
          genre: 'sortie',
          ligne: null,
          nom: LOT,
          message: VERROU,
          incertaine: false,
          ficheDisparue: false,
        },
      ],
      gestes: null,
      sorties: MESSAGE_REFUS_EN_ATTENTE,
    });
  });

  it('une annulation refusée n’attend rien, et une espèce refusée ne bloque pas les sorties', () => {
    const { result } = lireSortie();
    act(() => sortiesStore.setState({ dernierResultat: { type: 'refus', message: VERROU } }));
    act(() => refuserEspece());
    expect(result.current.refus.map((r) => r.genre)).toEqual(['espece']);
    expect(result.current.sorties).toBeNull();
  });

  it('issue incertaine : relire d’abord ; le doute d’une annulation n’est pas le sien', () => {
    const { result } = lireSortie();
    const doute = { bloqueJusquaRelecture: true, messageIncertain: COUPURE };
    act(() => {
      refuserSortie(COUPURE);
      sortiesStore.setState(doute);
    });
    expect(result.current.refus).toMatchObject([{ genre: 'sortie', incertaine: true }]);
    // Le doute porte sur le mouvement tenté : son lot reste nommé.
    act(() => sortiesStore.setState((s) => ({ formulaire: { ...s.formulaire, lot: 'AUTRE' } })));
    expect(result.current.refus).toMatchObject([{ nom: LOT, incertaine: true }]);
    expect(result.current.sorties).toBe(MESSAGE_BASE_A_RELIRE);
    act(() => refuserSortie(MESSAGE_BASE_A_RELIRE));
    expect(result.current.refus).toMatchObject([{ genre: 'sortie', incertaine: false }]);
  });

  it('pendant son écriture : rien n’attend, les sorties patientent', () => {
    const { result } = lireSortie();
    act(() => refuserSortie());
    act(() => sortiesStore.setState({ enregistrementEnCours: 'sortie' }));
    expect(result.current.refus).toEqual([]);
    expect(result.current.sorties).toBe(MESSAGE_ATTENDRE_ECRITURE);
    act(() => sortiesStore.setState({ enregistrementEnCours: 4, dernierResultat: null }));
    expect(result.current.sorties).toBeNull();
  });
});
