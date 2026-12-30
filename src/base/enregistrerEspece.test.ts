import { describe, expect, it } from 'vitest';
import { creerBancEspece, type BancEspece } from '../../tests/fabriques/bancEspece';
import { AUJOURDHUI_SYNTHESE } from '../../tests/fixtures/baseSyntheseV2';
import type { CleAttribut } from '../domaine/especes/attributs';
import type { ModificationEspece } from '../domaine/especes/modification';
import type { ValeurCellule } from '../domaine/modele/types';
import { calculerSynthese } from '../domaine/stock/syntheseStock';
import type { Carte, Synthese } from '../domaine/stock/syntheseTypes';
import { calculerVue } from '../domaine/stock/vueLots';
import { enregistrerEspece, type IssueEspece } from './enregistrerEspece';
import type { BaseChargee, Depot } from './types';

const ALPHA = 'Genre-test alpha';
const BETA = 'Genre-test beta';
const SILVA = 'Silva specimen';

const attributsDe = (base: BaseChargee, espece: string) =>
  base.classeurV2.attributsEspeces.find((a) => a.espece === espece)!;

const texte = (valeur: string): ValeurCellule => ({ type: 'texte', valeur });
const nombre = (valeur: number): ValeurCellule => ({ type: 'nombre', valeur });

/** Modification telle que l'écran la prépare : `avant` vient de la base ouverte. */
function modification(
  base: BaseChargee,
  espece: string,
  valeurs: Partial<Record<CleAttribut, ValeurCellule | null>>,
): ModificationEspece {
  const lu = attributsDe(base, espece);
  return {
    ligne: lu.ligne,
    code: lu.code,
    espece: lu.espece,
    champs: Object.fromEntries(
      Object.entries(valeurs).map(([cle, apres]) => [
        cle,
        { avant: lu[cle as CleAttribut], apres },
      ]),
    ),
  };
}

const lancer = (b: BancEspece, m: ModificationEspece, depot: Depot = b.depot) =>
  enregistrerEspece(m, { depot, base: b.base });

type Enregistree = Extract<IssueEspece, { type: 'enregistree' }>;
function attendue(i: IssueEspece): Enregistree & { base: BaseChargee } {
  if (i.type !== 'enregistree') {
    throw new Error('issue inattendue : ' + (i.type === 'refusee' ? i.message : i.type));
  }
  if (i.base === null) throw new Error('base relue absente');
  return { ...i, base: i.base };
}

const synthese = (base: BaseChargee): Synthese =>
  calculerSynthese(
    calculerVue(base.classeurV2),
    base.classeurV2.attributsEspeces,
    AUJOURDHUI_SYNTHESE,
  );
function carte<T>(c: Carte<T>): T {
  if (!c.ok) throw new Error('carte en échec');
  return c.valeur;
}
const sousLeSeuil = (base: BaseChargee): string[] =>
  carte(synthese(base).sousSeuil).sous.map((l) => l.espece);
const depasses = (base: BaseChargee): string[] =>
  carte(synthese(base).vieillissement).depasses.map((l) => l.espece);

describe('enregistrerEspece : renseigner, corriger, vider', () => {
  it.each([
    ['renseigner', BETA, 'famille', texte('Famille inventée'), 'Famille inventée'],
    ['corriger', ALPHA, 'dureeConservation', nombre(36), 36],
    ['vider', ALPHA, 'famille', null, null],
  ] as const)('%s : écrite, puis lue dans la base relue', async (_nom, espece, cle, apres, lu) => {
    const b = await creerBancEspece();
    const m = modification(b.base, espece, { [cle]: apres });
    const issue = attendue(await lancer(b, m));
    expect(issue.message).toBe('Attributs enregistrés');
    expect(issue.ligne).toBe(m.ligne);
    expect(issue.retrouveeApresCoupure).toBe(false);
    expect(issue.base.seq).toBe(b.base.seq + 1);
    expect(attributsDe(issue.base, espece)[cle]).toEqual(
      lu === null ? { etat: 'non_renseigne' } : { etat: 'renseigne', valeur: lu },
    );
    // Lots, mouvements et tests : intacts.
    expect(issue.base.classeurV2.lots).toEqual(b.base.classeurV2.lots);
    expect(issue.base.classeurV2.mouvements).toEqual(b.base.classeurV2.mouvements);
    expect(issue.base.classeurV2.tests).toEqual(b.base.classeurV2.tests);
  });

  it('relecture en échec après l’écriture : enregistrée, base à relire', async () => {
    const b = await creerBancEspece();
    const depot: Depot = {
      ...b.depot,
      charger: async () => {
        throw new Error('relecture impossible');
      },
    };
    const m = modification(b.base, ALPHA, { dureeConservation: nombre(36) });
    const issue = await lancer(b, m, depot);
    expect(issue).toEqual({
      type: 'enregistree',
      base: null,
      ligne: m.ligne,
      retrouveeApresCoupure: false,
      message: 'Attributs enregistrés',
    });
  });
});

describe('enregistrerEspece : la synthèse suit la base relue', () => {
  it('seuil corrigé au-dessus du stock : l’espèce passe sous le seuil', async () => {
    const b = await creerBancEspece();
    expect(sousLeSeuil(b.base)).not.toContain(BETA);
    const issue = attendue(
      await lancer(b, modification(b.base, BETA, { seuilMinimal: nombre(100000) })),
    );
    expect(sousLeSeuil(issue.base)).toContain(BETA);
  });

  it('seuil vidé : l’espèce sort des alertes de seuil', async () => {
    const b = await creerBancEspece();
    expect(sousLeSeuil(b.base)).toContain(ALPHA);
    const issue = attendue(await lancer(b, modification(b.base, ALPHA, { seuilMinimal: null })));
    expect(sousLeSeuil(issue.base)).not.toContain(ALPHA);
  });

  it('durée illisible corrigée : les lots trop vieux passent dans les dépassés', async () => {
    const b = await creerBancEspece();
    expect(depasses(b.base)).not.toContain(SILVA);
    const issue = attendue(
      await lancer(b, modification(b.base, SILVA, { dureeConservation: nombre(12) })),
    );
    expect(depasses(issue.base)).toContain(SILVA);
  });
});
