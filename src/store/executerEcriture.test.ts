import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from '../base/erreurs';
import type { BaseChargee, Depot } from '../base/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from './baseStore';
import type { IssueEcriture, OptionsExecution } from './executerEcriture';
import { abonnerLeveeBlocage, appliquerIssueALaBase, executerEcriture } from './executerEcriture';
import { MESSAGE_BASE_A_RELIRE, MESSAGE_DEJA_EN_COURS, RAISON_BASE } from './messages';

const BASE = { seq: 1 } as unknown as BaseChargee;
const DEPOT = {} as Depot;
const ORIGINAL = baseStore.getState();

type Issue = IssueEcriture & { message?: string };

function pret(): void {
  baseStore.setState({
    etat: { statut: 'pret', base: BASE, vue: {} as never, bandeauFormat2: false },
    depot: DEPOT,
    ecritureEnCours: null,
  });
}

function options(surcharge: Partial<OptionsExecution<Issue>> = {}): OptionsExecution<Issue> {
  return {
    cle: 'geste',
    permission: () => ({ permis: true }),
    bloque: () => false,
    enCours: () => false,
    poserEnCours: vi.fn(),
    ecrire: vi.fn(async () => ({ type: 'enregistree', base: null }) as Issue),
    messageErreurInattendue: (d) => `Inattendu : ${d}`,
    ...surcharge,
  };
}

let remplacer: ReturnType<typeof vi.fn>;
let marquer: ReturnType<typeof vi.fn>;

beforeEach(() => {
  pret();
  remplacer = vi.fn(() => true);
  marquer = vi.fn();
  baseStore.setState({
    remplacer: remplacer as never,
    marquerARelire: marquer as never,
    assurerBaseAJour: vi.fn(async () => 'ok') as never,
  });
});

afterEach(() => {
  baseStore.setState({
    remplacer: ORIGINAL.remplacer,
    marquerARelire: ORIGINAL.marquerARelire,
    assurerBaseAJour: ORIGINAL.assurerBaseAJour,
    ecritureEnCours: null,
  });
});

describe('executerEcriture : refus avant écriture', () => {
  it("refuse sans base prête et n'appelle pas l'écriture", async () => {
    baseStore.setState({ etat: { statut: 'chargement' } });
    const o = options();
    expect(await executerEcriture(o)).toEqual({ type: 'refus_local', message: RAISON_BASE });
    expect(o.ecrire).not.toHaveBeenCalled();
  });

  it('refuse avec la raison de la permission', async () => {
    const o = options({ permission: () => ({ permis: false, raison: 'Pas ici.' }) });
    expect(await executerEcriture(o)).toEqual({ type: 'refus_local', message: 'Pas ici.' });
  });

  it('refuse tant que la base est à relire', async () => {
    const o = options({ bloque: () => true });
    expect(await executerEcriture(o)).toEqual({
      type: 'refus_local',
      message: MESSAGE_BASE_A_RELIRE,
    });
  });

  it('refuse si une écriture est déjà en cours', async () => {
    const o = options({ enCours: () => true });
    expect(await executerEcriture(o)).toEqual({
      type: 'refus_local',
      message: MESSAGE_DEJA_EN_COURS,
    });
  });

  it("refuse si le verrou d'onglet est pris ailleurs, sans le libérer", async () => {
    baseStore.setState({ ecritureEnCours: 'reception' });
    const o = options();
    expect(await executerEcriture(o)).toEqual({
      type: 'refus_local',
      message: MESSAGE_ECRITURE_EN_COURS,
    });
    expect(baseStore.getState().ecritureEnCours).toBe('reception');
    expect(o.poserEnCours).not.toHaveBeenCalled();
  });

  it('refuse en repli et sur échec de relecture', async () => {
    baseStore.setState({ assurerBaseAJour: vi.fn(async () => 'repli') as never });
    expect(await executerEcriture(options())).toEqual({
      type: 'refus_local',
      message: MESSAGE_BASE_EN_REPLI,
    });
    baseStore.setState({ assurerBaseAJour: vi.fn(async () => 'echec') as never });
    expect(await executerEcriture(options())).toEqual({
      type: 'refus_local',
      message: MESSAGES_DEPOT.injoignable,
    });
    expect(baseStore.getState().ecritureEnCours).toBeNull();
  });
});

describe('executerEcriture : erreur inattendue', () => {
  it('traduit, libère le verrou et remet enCours à faux', async () => {
    const o = options({
      ecrire: vi.fn(async () => {
        throw new Error('classeur illisible.');
      }),
    });
    expect(await executerEcriture(o)).toEqual({
      type: 'refus_local',
      message: 'Inattendu : classeur illisible',
    });
    expect(baseStore.getState().ecritureEnCours).toBeNull();
    expect(o.poserEnCours).toHaveBeenNthCalledWith(1, true);
    expect(o.poserEnCours).toHaveBeenLastCalledWith(false);
  });
});

describe('executerEcriture : issues', () => {
  it('enregistrée avec base : remplace', async () => {
    const o = options({ ecrire: async () => ({ type: 'enregistree', base: BASE }) });
    const r = await executerEcriture(o);
    expect(r.type).toBe('issue');
    expect(remplacer).toHaveBeenCalledWith(BASE);
    expect(marquer).not.toHaveBeenCalled();
    expect(baseStore.getState().ecritureEnCours).toBeNull();
  });

  it('enregistrée sans base : marque à relire', async () => {
    await executerEcriture(options());
    expect(marquer).toHaveBeenCalledTimes(1);
    expect(remplacer).not.toHaveBeenCalled();
  });

  it('refusée avec base relue : remplace ; sans : ne touche à rien', async () => {
    await executerEcriture(options({ ecrire: async () => ({ type: 'refusee', baseRelue: BASE }) }));
    expect(remplacer).toHaveBeenCalledWith(BASE);
    remplacer.mockClear();
    await executerEcriture(options({ ecrire: async () => ({ type: 'refusee' }) }));
    expect(remplacer).not.toHaveBeenCalled();
    expect(marquer).not.toHaveBeenCalled();
  });

  it('incertaine : marque à relire puis prévient le store', async () => {
    const surIncertaine = vi.fn();
    const issue: Issue = { type: 'incertaine', message: 'Coupure.' };
    const r = await executerEcriture(options({ ecrire: async () => issue, surIncertaine }));
    expect(r).toEqual({ type: 'issue', issue });
    expect(marquer).toHaveBeenCalledTimes(1);
    expect(surIncertaine).toHaveBeenCalledWith(issue);
  });
});

describe('appliquerIssueALaBase et abonnerLeveeBlocage', () => {
  it('appliquerIssueALaBase suit le type de l’issue', () => {
    appliquerIssueALaBase({ type: 'enregistree', base: BASE });
    expect(remplacer).toHaveBeenCalledWith(BASE);
    appliquerIssueALaBase({ type: 'incertaine', message: 'x' });
    expect(marquer).toHaveBeenCalledTimes(1);
  });

  it('une relecture lève le blocage seulement s’il est posé', () => {
    let bloque = false;
    const lever = vi.fn();
    const stop = abonnerLeveeBlocage(() => bloque, lever);
    baseStore.setState({ relectures: baseStore.getState().relectures + 1 });
    expect(lever).not.toHaveBeenCalled();
    bloque = true;
    baseStore.setState({ relectures: baseStore.getState().relectures + 1 });
    expect(lever).toHaveBeenCalledTimes(1);
    baseStore.setState({ ecritureEnCours: null });
    expect(lever).toHaveBeenCalledTimes(1);
    stop();
    baseStore.setState({ relectures: baseStore.getState().relectures + 1 });
    expect(lever).toHaveBeenCalledTimes(1);
  });
});
