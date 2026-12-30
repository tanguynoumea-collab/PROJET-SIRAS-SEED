import { describe, expect, it } from 'vitest';
import { classeurV2, listesV2, lotV2, testV2 } from '../../../tests/fabriques/classeurV2';
import type { LotV2, TestV2 } from '../modele/typesV2';
import { calculerVue } from '../stock/vueLots';
import { controlerTest } from './controlerTest';
import { MESSAGES_GESTE, type SaisieTest } from './types';

const AUJOURDHUI = 46000;
const saisie = (extra: Partial<SaisieTest> = {}): SaisieTest => ({
  lot: 'EXA-250002',
  type: 'comptage',
  dateSerie: 45990,
  valeurTexte: '69,5',
  ...extra,
});
const ctx = (lots: LotV2[] = [lotV2(2)], tests: TestV2[] = []) => ({
  vue: calculerVue(classeurV2(lots, [], tests)),
  listes: listesV2(),
  aujourdhui: AUJOURDHUI,
});
const codes = (r: ReturnType<typeof controlerTest>) => r.problemes.map((p) => p.code);

describe('controlerTest : comptage', () => {
  it('écrit une ligne de TabTests avec les graines par gramme', () => {
    const r = controlerTest(saisie(), ctx());
    expect(r.pret).toBe(true);
    expect(r.ecritures?.completion).toBeNull();
    expect(r.ecritures?.ajouts).toEqual([
      {
        table: 'TabTests',
        valeurs: {
          Identifiant: { type: 'texte', valeur: 'EXA-250002' },
          Date: { type: 'date', serie: 45990 },
          Type: { type: 'texte', valeur: 'comptage' },
          'Graines par gramme': { type: 'nombre', valeur: 69.5 },
        },
      },
    ]);
  });

  it.each(['0', ''])('valeur %j refusée', (valeurTexte) => {
    const r = controlerTest(saisie({ valeurTexte }), ctx());
    expect(codes(r)).toContain('valeur_invalide');
    expect(r.pret).toBe(false);
    expect(r.ecritures).toBeNull();
  });
});

describe('controlerTest : germination', () => {
  const taux = (valeurTexte: string) => {
    const r = controlerTest(saisie({ type: 'germination', valeurTexte }), ctx());
    const v = r.ecritures?.ajouts[0]?.valeurs['Taux de germination'];
    return { r, valeur: v?.type === 'nombre' ? v.valeur : null };
  };

  it('écrit le taux en fraction avec 4 décimales au plus', () => {
    expect(taux('72,5').valeur).toBe(0.725);
    expect(taux('0').valeur).toBe(0);
    expect(taux('100').valeur).toBe(1);
    expect(taux('33,33').valeur).toBe(0.3333);
    const r = taux('72,5').r;
    expect(r.ecritures?.ajouts[0]?.valeurs).not.toHaveProperty('Graines par gramme');
    expect(r.ecritures?.ajouts[0]?.valeurs['Type']).toEqual({
      type: 'texte',
      valeur: 'germination',
    });
  });

  it.each(['100,5', 'abc', ''])('taux %j hors bornes', (valeurTexte) => {
    const { r } = taux(valeurTexte);
    expect(codes(r)).toContain('taux_hors_bornes');
    expect(r.pret).toBe(false);
  });
});

describe('controlerTest : type, date, doublon, statut', () => {
  it('type vide : type_test_absent', () => {
    const r = controlerTest(saisie({ type: '' }), ctx());
    expect(codes(r)).toContain('type_test_absent');
    expect(r.problemes.find((p) => p.code === 'type_test_absent')?.message).toBe(
      MESSAGES_GESTE.typeTest,
    );
    expect(r.pret).toBe(false);
  });

  it('date absente ou future : erreur', () => {
    expect(codes(controlerTest(saisie({ dateSerie: null }), ctx()))).toContain('date_absente');
    expect(codes(controlerTest(saisie({ dateSerie: 46001 }), ctx()))).toContain('date_future');
  });

  it('test identique déjà présent : avertissement test_en_double, geste prêt', () => {
    const existant = testV2(2, { identifiant: 'EXA-250002', date: 45990, grainesParGramme: 69.5 });
    const r = controlerTest(saisie(), ctx([lotV2(2)], [existant]));
    expect(r.problemes.find((p) => p.code === 'test_en_double')?.gravite).toBe('avertissement');
    expect(r.pret).toBe(true);
    const autre = controlerTest(saisie({ valeurTexte: '70' }), ctx([lotV2(2)], [existant]));
    expect(codes(autre)).not.toContain('test_en_double');
  });

  it('doublon de germination comparé sur la fraction', () => {
    const existant = testV2(2, {
      identifiant: 'EXA-250002',
      date: 45990,
      type: 'Germination',
      grainesParGramme: null,
      tauxGermination: 0.725,
    });
    const r = controlerTest(
      saisie({ type: 'germination', valeurTexte: '72,5' }),
      ctx([lotV2(2)], [existant]),
    );
    expect(codes(r)).toContain('test_en_double');
  });

  it('lot clôturé : statut_refuse', () => {
    const r = controlerTest(saisie(), ctx([lotV2(2, { cloture: 'Éliminé', dateCloture: 45950 })]));
    expect(codes(r)).toContain('statut_refuse');
    expect(r.problemes.find((p) => p.code === 'statut_refuse')?.message).toBe(
      'Ce lot est clôturé (Éliminé) : annulez la clôture avant de saisir un test.',
    );
    expect(r.pret).toBe(false);
  });

  it('lot introuvable', () => {
    expect(codes(controlerTest(saisie({ lot: 'ZZZ-1' }), ctx()))).toContain('lot_introuvable');
  });
});

describe('controlerTest : test de même date (D-16)', () => {
  const existant = testV2(2, { identifiant: 'EXA-250002', date: 45990, grainesParGramme: 40 });
  const avec = (extra: Partial<SaisieTest>, t: TestV2 = existant) =>
    controlerTest(saisie(extra), ctx([lotV2(2)], [t]));

  it('valeur différente : avertissement sur la date, geste prêt', () => {
    const r = avec({ valeurTexte: '50' });
    expect(r.problemes.find((p) => p.code === 'test_meme_date')).toEqual({
      code: 'test_meme_date',
      champ: 'date',
      gravite: 'avertissement',
      message: MESSAGES_GESTE.testMemeDate,
    });
    expect(codes(r)).not.toContain('test_en_double');
    expect(r.pret).toBe(true);
  });

  it('avertit avant que la valeur soit tapée', () => {
    expect(codes(avec({ valeurTexte: '' }))).toContain('test_meme_date');
  });

  it('même valeur : le doublon seul', () => {
    const c = codes(avec({ valeurTexte: '40' }));
    expect(c).toContain('test_en_double');
    expect(c).not.toContain('test_meme_date');
  });

  it.each([
    ['sans valeur lisible', { grainesParGramme: null }],
    ['autre type', { type: 'germination', grainesParGramme: null, tauxGermination: 0.5 }],
    ['autre date', { date: 45989 }],
  ])('aucun avertissement : %s', (_nom, extra) => {
    const c = codes(avec({ valeurTexte: '50' }, { ...existant, ...extra }));
    expect(c).not.toContain('test_meme_date');
    expect(c).not.toContain('test_en_double');
  });
});
