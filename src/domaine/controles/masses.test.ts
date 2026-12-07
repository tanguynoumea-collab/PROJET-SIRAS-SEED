import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { analyserMasse, controlerMasses } from './masses';

const codes = (r: ReturnType<typeof analyserMasse>) => r.problemes.map((p) => p.code);

describe('analyserMasse', () => {
  it('convertit les kg en g exactement', () => {
    expect(analyserMasse('1,25', 'kg').grammes).toBe(1250);
    expect(analyserMasse('1.005', 'kg').grammes).toBe(1005);
    expect(analyserMasse('0,001', 'kg').grammes).toBe(1);
  });

  it('lit les grammes avec espaces et décimales', () => {
    expect(analyserMasse('1 250', 'g').grammes).toBe(1250);
    expect(analyserMasse('100,25', 'g').grammes).toBe(100.25);
    expect(analyserMasse('1250 g', undefined).grammes).toBe(1250);
  });

  it('signale « 1.250 g » comme ambigu sans deviner autre chose', () => {
    const r = analyserMasse('1.250', 'g');
    expect(r.grammes).toBe(1250);
    expect(codes(r)).toEqual(['a_verifier']);
  });

  it('exige une unité', () => {
    const r = analyserMasse('12', undefined);
    expect(r.grammes).toBeNull();
    expect(r.problemes[0]).toMatchObject({ code: 'unite_manquante', gravite: 'erreur' });
    expect(r.problemes[0]?.message).toContain('Choisissez kg ou g');
  });

  it('refuse zéro, négatif et lettres', () => {
    expect(codes(analyserMasse('0', 'g'))).toEqual(['masse_invalide']);
    expect(codes(analyserMasse('-5', 'g'))).toEqual(['masse_invalide']);
    expect(codes(analyserMasse('12 abc', 'g'))).toEqual(['masse_illisible']);
  });

  it('admet une masse triée à 0', () => {
    expect(analyserMasse('0', 'g', 'masseTriee')).toMatchObject({ grammes: 0, problemes: [] });
  });

  it('avertit au-dessus de 200 000 g', () => {
    expect(codes(analyserMasse('250', 'kg'))).toEqual(['masse_elevee']);
  });

  it('un champ vide ne produit rien', () => {
    expect(analyserMasse('  ', undefined)).toEqual({ grammes: null, problemes: [] });
  });

  it('propriété : n grammes écrits en kg reviennent à n', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 199_999 }), (n) => {
        const kg = String(n / 1000).replace('.', ',');
        expect(analyserMasse(kg, 'kg').grammes).toBe(n);
      }),
    );
  });
});

describe('controlerMasses', () => {
  it('bloque une masse triée supérieure à la brute', () => {
    const p = controlerMasses(500, 600);
    expect(p[0]).toMatchObject({ code: 'triee_superieure_brute', gravite: 'erreur' });
    expect(p[0]?.message).toContain('600');
    expect(p[0]?.message).toContain('500');
  });

  it('avertit pour une triée à 0', () => {
    expect(controlerMasses(500, 0)[0]).toMatchObject({
      code: 'stock_inconnu',
      gravite: 'avertissement',
    });
  });

  it('ok quand cohérent ou incomplet', () => {
    expect(controlerMasses(500, 400)).toEqual([]);
    expect(controlerMasses(null, 400)).toEqual([]);
  });
});
