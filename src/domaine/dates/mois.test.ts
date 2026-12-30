import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ajouterMois, moisEcoules, moisEcoulesExacts } from './mois';
import { isoDepuisSerie, serieDepuisIso } from './serie';

const s = (iso: string): number => serieDepuisIso(iso)!;
const plus = (iso: string, n: number): string => isoDepuisSerie(ajouterMois(s(iso), n));

describe('ajouterMois', () => {
  it('borne le jour au dernier jour du mois d’arrivée', () => {
    expect(plus('2025-01-31', 1)).toBe('2025-02-28');
    expect(plus('2024-01-31', 1)).toBe('2024-02-29');
    expect(plus('2025-01-31', 2)).toBe('2025-03-31');
  });

  it('passe les années', () => {
    expect(plus('2025-12-15', 12)).toBe('2026-12-15');
  });

  it('ne garde que la partie entière de la série', () => {
    expect(ajouterMois(s('2025-12-15') + 0.75, 12)).toBe(s('2026-12-15'));
  });
});

describe('moisEcoules', () => {
  it('compte l’anniversaire pile', () => {
    expect(moisEcoules(s('2025-12-15'), s('2026-12-14'))).toBe(11);
    expect(moisEcoules(s('2025-12-15'), s('2026-12-15'))).toBe(12);
  });

  it('donne 0 si la fin précède le début', () => {
    expect(moisEcoules(s('2026-03-01'), s('2026-02-01'))).toBe(0);
  });

  it('compte depuis le début : le 31 ne se perd pas', () => {
    expect(moisEcoules(s('2025-01-31'), s('2025-02-28'))).toBe(1);
    expect(moisEcoules(s('2025-01-31'), s('2025-03-30'))).toBe(1);
    expect(moisEcoules(s('2025-01-31'), s('2025-03-31'))).toBe(2);
  });

  it('ignore l’heure des deux séries', () => {
    expect(moisEcoules(s('2025-12-15') + 0.9, s('2026-12-15') + 0.1)).toBe(12);
  });
});

describe('moisEcoulesExacts', () => {
  it('est entier le jour anniversaire', () => {
    expect(moisEcoulesExacts(s('2025-12-15'), s('2026-12-15'))).toBe(12);
  });

  it('est strictement entre n et n+1 entre deux anniversaires', () => {
    const x = moisEcoulesExacts(s('2025-12-15'), s('2026-12-16'));
    expect(x).toBeGreaterThan(12);
    expect(x).toBeLessThan(13);
  });

  it('donne 0 si la fin précède le début', () => {
    expect(moisEcoulesExacts(s('2026-03-01'), s('2026-02-01'))).toBe(0);
  });

  it('dépasse n exactement quand l’anniversaire n est passé', () => {
    const debuts = fc.integer({ min: s('1995-01-01'), max: s('2060-12-31') });
    fc.assert(
      fc.property(
        debuts,
        fc.integer({ min: -60, max: 20000 }),
        fc.integer({ min: 1, max: 600 }),
        (debut, ecart, n) => {
          const fin = debut + ecart;
          expect(moisEcoulesExacts(debut, fin) > n).toBe(ajouterMois(debut, n) < fin);
        },
      ),
      { numRuns: 500 },
    );
    // Les abords de l'anniversaire, que le tirage large atteint rarement.
    fc.assert(
      fc.property(
        debuts,
        fc.integer({ min: 1, max: 600 }),
        fc.integer({ min: -2, max: 2 }),
        (debut, n, delta) => {
          const fin = ajouterMois(debut, n) + delta;
          expect(moisEcoulesExacts(debut, fin) > n).toBe(delta > 0);
        },
      ),
    );
  });
});
