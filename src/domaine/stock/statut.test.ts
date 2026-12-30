import { describe, expect, it } from 'vitest';
import verite from './verite.json';
import { indexerParIdentifiant, verifierIdentifiant, cleIdentifiant } from './identifiant';
import {
  arrondir,
  calculerRestantV2,
  calculerStatutV2,
  dernierTest,
  rangDernierTest,
  grainesDisponibles,
  type TestPourDernier,
} from './statut';

describe('arrondir', () => {
  it('arrondit loin de zéro, sans -0', () => {
    expect(arrondir(2.0005, 3)).toBe(2.001);
    expect(arrondir(-2.0005, 3)).toBe(-2.001);
    expect(arrondir(0.0015, 3)).toBe(0.002);
    expect(arrondir(-0.0001, 3)).toBe(0);
    expect(Object.is(arrondir(-0.0001, 3), -0)).toBe(false);
    expect(arrondir(4.95, 0)).toBe(5);
    expect(arrondir(0.1 + 0.2, 3)).toBe(0.3);
  });
});

describe('calculerRestantV2', () => {
  const mv = (porteSur: string | null, masseG: number | null) => ({
    identifiant: 'X',
    porteSur,
    masseG,
  });
  it('rend null sans masse triée', () => {
    expect(calculerRestantV2(null, [mv('trié', 1)])).toBeNull();
  });
  it('soustrait les mouvements trié', () => {
    expect(calculerRestantV2(100, [mv('trié', 40)])).toBe(60);
    expect(calculerRestantV2(100, [mv('brut', 40)])).toBe(100);
    expect(calculerRestantV2(100, [mv('TRIÉ', 40)])).toBe(60);
    expect(calculerRestantV2(100, [mv(null, 40)])).toBe(100);
    expect(calculerRestantV2(100, [mv('trié', null)])).toBe(100);
    expect(calculerRestantV2(100, [mv('trié', -10)])).toBe(110);
  });
});

describe('calculerStatutV2', () => {
  const base = {
    masseBruteG: null,
    masseTrieeG: null,
    cloture: null,
    clotureAnnulee: null,
    restantG: null,
  };
  it('clôture annulée : retombe sur la règle sans clôture (À trier, Épuisé)', () => {
    const annulee = { ...base, cloture: 'Éliminé', clotureAnnulee: 46010 };
    expect(calculerStatutV2({ ...annulee, masseBruteG: 1000 })).toBe('À trier');
    expect(calculerStatutV2({ ...annulee, masseBruteG: 1000, masseTrieeG: 5, restantG: 0 })).toBe(
      'Épuisé',
    );
  });
  it('suit la cascade', () => {
    expect(calculerStatutV2({ ...base, masseTrieeG: 1, cloture: 'Éliminé', restantG: 1 })).toBe(
      'Éliminé',
    );
    expect(
      calculerStatutV2({
        ...base,
        masseTrieeG: 1,
        cloture: 'Introuvable',
        clotureAnnulee: 46100,
        restantG: 1,
      }),
    ).toBe('Disponible');
    expect(calculerStatutV2(base)).toBe('Masse inconnue');
    expect(calculerStatutV2({ ...base, masseBruteG: 5 })).toBe('À trier');
    expect(calculerStatutV2({ ...base, masseTrieeG: 0, restantG: 0 })).toBe('Épuisé');
    expect(calculerStatutV2({ ...base, masseTrieeG: 5, restantG: -10 })).toBe('Épuisé');
    expect(calculerStatutV2({ ...base, masseTrieeG: 5, restantG: 0 })).toBe('Épuisé');
    expect(calculerStatutV2({ ...base, masseTrieeG: 5, restantG: 60 })).toBe('Disponible');
  });
});

describe('rangDernierTest', () => {
  const t = (date: number | null, valeur: number | null, type = 'comptage') => ({
    identifiant: 'EXA-1',
    date,
    type,
    valeur,
  });

  it('indice de la ligne retenue : date maximale, première ligne à date égale', () => {
    expect(rangDernierTest([t(1, 10), t(3, 12), t(3, 11)], 'comptage')).toBe(1);
    expect(rangDernierTest([t(null, 7), t(2, 8)], 'comptage')).toBe(1);
    expect(rangDernierTest([t(null, 7), t(null, 8)], 'comptage')).toBe(0);
  });

  it('null sans valeur lisible du type demandé', () => {
    expect(rangDernierTest([t(1, null), t(2, 0.5, 'germination')], 'comptage')).toBeNull();
  });
});

describe('dernierTest', () => {
  const t = (date: number | null, valeur: number | null, type = 'comptage'): TestPourDernier => ({
    identifiant: 'X',
    date,
    type,
    valeur,
  });
  it('choisit la date maximale, la première en cas d ex æquo', () => {
    expect(dernierTest([t(1, 10), t(3, 12), t(2, 11)], 'comptage')).toEqual({
      date: 3,
      valeur: 12,
    });
    expect(dernierTest([t(3, 8), t(3, 9)], 'comptage')).toEqual({ date: 3, valeur: 8 });
  });
  it('gère le non daté, les valeurs vides, la casse et le zéro', () => {
    expect(dernierTest([t(null, 7)], 'comptage')).toEqual({ date: null, valeur: 7 });
    expect(dernierTest([t(5, null), t(4, 5)], 'comptage')).toEqual({ date: 4, valeur: 5 });
    expect(dernierTest([t(null, 3), t(6, 6)], 'comptage')).toEqual({ date: 6, valeur: 6 });
    expect(dernierTest([t(5, 0, 'GERMINATION')], 'germination')).toEqual({ date: 5, valeur: 0 });
    expect(dernierTest([t(5, 1, 'germination')], 'comptage')).toBeNull();
  });
});

describe('grainesDisponibles', () => {
  it('calcule et arrondit', () => {
    expect(grainesDisponibles(60, 12.5)).toBe(750);
    expect(grainesDisponibles(-5, 4)).toBe(0);
    expect(grainesDisponibles(null, 4)).toBeNull();
    expect(grainesDisponibles(4, null)).toBeNull();
    expect(grainesDisponibles(1.5, 3.3)).toBe(5);
  });
});

describe('table de vérité v2', () => {
  const mouvements = indexerParIdentifiant(
    verite.mouvements.map((m) => ({
      identifiant: m.identifiant as string | null,
      porteSur: m.porteSur,
      masseG: m.masseG,
    })),
  );
  const tests = indexerParIdentifiant(verite.tests);

  it('compte 26 cas à identifiants valides et uniques', () => {
    expect(verite.lots).toHaveLength(26);
    const cles = verite.lots.map((l) => cleIdentifiant(l.identifiant));
    expect(new Set(cles).size).toBe(26);
    for (const l of verite.lots)
      expect(verifierIdentifiant(l.identifiant)).toEqual({ valide: true });
  });

  for (const l of verite.lots) {
    it(l.cas, () => {
      const cle = cleIdentifiant(l.identifiant);
      const mvts = mouvements.get(cle) ?? [];
      const ts = tests.get(cle) ?? [];
      const restant = calculerRestantV2(l.masseTrieeG, mvts);
      const statut = calculerStatutV2({
        masseBruteG: l.masseBruteG,
        masseTrieeG: l.masseTrieeG,
        cloture: l.cloture,
        clotureAnnulee: l.clotureAnnulee,
        restantG: restant,
      });
      const comptage = dernierTest(
        ts.map((x) => ({
          identifiant: x.identifiant,
          date: x.date,
          type: x.type,
          valeur: x.grainesParGramme,
        })),
        'comptage',
      );
      const germination = dernierTest(
        ts.map((x) => ({
          identifiant: x.identifiant,
          date: x.date,
          type: x.type,
          valeur: x.tauxGermination,
        })),
        'germination',
      );
      const gpg = comptage?.valeur ?? null;
      expect({
        restantG: restant,
        statut,
        dernierComptage: comptage?.date ?? null,
        grainesParGramme: gpg,
        dernierTestGermination: germination?.date ?? null,
        tauxGermination: germination?.valeur ?? null,
        grainesDisponibles: grainesDisponibles(restant, gpg),
      }).toStrictEqual(l.attendu);
    });
  }
});
