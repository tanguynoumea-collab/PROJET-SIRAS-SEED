import { describe, expect, it } from 'vitest';
import { analyserTaux, NOMS_LISTE } from './communFiche';

describe('analyserTaux', () => {
  it('lit « 85 % » et « 85 » comme 0,85', () => {
    expect(analyserTaux('85 %')).toEqual({ fraction: 0.85, problemes: [] });
    expect(analyserTaux('85')).toEqual({ fraction: 0.85, problemes: [] });
  });
  it('signale un taux sans % inférieur à 1', () => {
    const r = analyserTaux('0,8');
    expect(r.fraction).toBe(0.8);
    expect(r.problemes.map((p) => p.code)).toEqual(['a_verifier']);
  });
  it('refuse un taux au-dessus de 100 %', () => {
    const r = analyserTaux('120 %');
    expect(r.fraction).toBeNull();
    expect(r.problemes.map((p) => p.code)).toEqual(['taux_invalide']);
  });
  it('rend un problème pour un texte illisible', () => {
    const r = analyserTaux('abc');
    expect(r.fraction).toBeNull();
    expect(r.problemes.map((p) => p.code)).toEqual(['taux_illisible']);
  });
  it('rend un problème pour une chaîne vide', () => {
    const r = analyserTaux('');
    expect(r.fraction).toBeNull();
  });
});

describe('NOMS_LISTE', () => {
  it('nomme chaque champ de liste', () => {
    expect(Object.keys(NOMS_LISTE).sort()).toEqual(
      ['client', 'collecteur', 'commune', 'espece', 'lieu', 'lieuStockage', 'site'].sort(),
    );
  });
});
