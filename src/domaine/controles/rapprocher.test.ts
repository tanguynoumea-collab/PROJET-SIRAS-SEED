import { describe, expect, it } from 'vitest';
import {
  distanceDamerauLevenshtein,
  preparerListe,
  rapprocher,
  rapprocherLieu,
} from './rapprocher';

const especes = preparerListe([
  { valeur: 'Fictivia exempla', code: 'FEX' },
  { valeur: 'Imaginaria fausta', code: 'FOS' },
  { valeur: 'Quimera tertia', code: null },
]);

describe('distanceDamerauLevenshtein', () => {
  it('compte substitution, insertion et transposition', () => {
    expect(distanceDamerauLevenshtein('abc', 'abc')).toBe(0);
    expect(distanceDamerauLevenshtein('abc', 'abd')).toBe(1);
    expect(distanceDamerauLevenshtein('abc', 'acb')).toBe(1);
    expect(distanceDamerauLevenshtein('', 'abc')).toBe(3);
  });
});

describe('rapprocher', () => {
  it('propose le nom proche, sans le choisir seul', () => {
    const r = rapprocher('fictivia exempl', especes);
    expect(r.statut).toBe('candidats');
    expect(r.candidats[0]?.valeur).toBe('Fictivia exempla');
  });

  it('un code exact rend le nom latin de la liste', () => {
    const r = rapprocher('FEX', especes);
    expect(r).toMatchObject({ statut: 'exact', valeur: 'Fictivia exempla' });
  });

  it('replie les confusions 0/O et 5/S sur les codes', () => {
    const r = rapprocher('F05', especes);
    expect(r).toMatchObject({ statut: 'exact', valeur: 'Imaginaria fausta' });
    expect(r.candidats[0]?.score).toBe(0.98);
  });

  it('un nom exact (accents et casse près) est exact', () => {
    expect(rapprocher('QUIMERA  Tertia', especes)).toMatchObject({
      statut: 'exact',
      valeur: 'Quimera tertia',
    });
  });

  it('deux ex æquo ne sont jamais exacts', () => {
    const liste = preparerListe([{ valeur: 'Fictivia alpha' }, { valeur: 'Fictivia beta' }]);
    const r = rapprocher('fictivia', liste);
    expect(r.statut).toBe('candidats');
    expect(r.candidats).toHaveLength(2);
  });

  it('au plus 5 candidats, tous >= 0,6', () => {
    const liste = preparerListe(
      Array.from({ length: 12 }, (_, i) => ({ valeur: `Fictivia espece${i}` })),
    );
    const r = rapprocher('fictivia', liste);
    expect(r.candidats.length).toBeLessThanOrEqual(5);
    expect(r.candidats.every((c) => c.score >= 0.6)).toBe(true);
  });

  describe('exact seulement si égalité (défaut 3, recette 03-09)', () => {
    const proches = preparerListe([
      { valeur: 'Fictivia exemplus', code: 'FXS' },
      { valeur: 'Fictivia exemplum', code: 'FXM' },
      { valeur: 'Fictivia éxemplar' },
    ]);
    const seule = preparerListe([{ valeur: 'Fictivia pseudoexemplus' }]);

    it('terminaison différente : candidats, aucun exact', () => {
      const r = rapprocher('Fictivia pseudoexemplum', seule);
      expect(r.statut).toBe('candidats');
      expect(r.valeur).toBeUndefined();
      expect(r.candidats[0]?.valeur).toBe('Fictivia pseudoexemplus');
      expect(r.candidats[0]!.score).toBeGreaterThan(0.95);
    });

    it('nom proche de deux entrées : candidats du plus proche au moins proche', () => {
      const r = rapprocher('Fictivia exemplux', proches);
      expect(r.statut).toBe('candidats');
      expect(r.valeur).toBeUndefined();
      const scores = r.candidats.map((c) => c.score);
      expect([...scores].sort((a, b) => b - a)).toEqual(scores);
    });

    it('égalité sans tenir compte de la casse ni des accents : exact', () => {
      expect(rapprocher('FICTIVIA  exemplum', proches)).toMatchObject({
        statut: 'exact',
        valeur: 'Fictivia exemplum',
      });
      expect(rapprocher('fictivia exemplar', proches)).toMatchObject({
        statut: 'exact',
        valeur: 'Fictivia éxemplar',
      });
    });

    it('code exact : exact', () => {
      expect(rapprocher('fxm', proches)).toMatchObject({
        statut: 'exact',
        valeur: 'Fictivia exemplum',
      });
    });
  });

  it('aucune entrée proche : aucun', () => {
    expect(rapprocher('zzzzzzzz', especes).statut).toBe('aucun');
    expect(rapprocher('   ', especes).statut).toBe('aucun');
  });
});

describe('rapprocherLieu', () => {
  const sites = preparerListe([
    { valeur: 'Village (Lieu-dit)' },
    { valeur: 'Village' },
    { valeur: 'Autre bourg' },
  ]);

  it('un lieu proche mais différent reste en candidats', () => {
    const r = rapprocherLieu('Vilage', '', sites);
    expect(r.statut).toBe('candidats');
    expect(r.candidats[0]?.valeur).toBe('Village');
  });

  it('retrouve la combinaison « Commune (site) »', () => {
    const r = rapprocherLieu('Village', 'Lieu-dit', sites);
    expect(r).toMatchObject({ statut: 'exact', valeur: 'Village (Lieu-dit)' });
  });

  it("une case seule exacte ne suffit pas quand l'autre est remplie", () => {
    const r = rapprocherLieu('Village', 'Inconnu', sites);
    expect(r.statut).toBe('candidats');
    expect(r.texteLibre).toBe('Village (Inconnu)');
  });

  it('la commune seule est rapprochée normalement', () => {
    const r = rapprocherLieu('Village', '', sites);
    expect(r).toMatchObject({ statut: 'exact', valeur: 'Village' });
    expect(r.texteLibre).toBe('Village');
  });

  it('rien : aucun', () => {
    expect(rapprocherLieu('', '', sites)).toMatchObject({ statut: 'aucun', texteLibre: '' });
  });
});
