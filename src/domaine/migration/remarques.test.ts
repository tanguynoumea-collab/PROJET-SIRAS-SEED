import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { serieDepuisIso } from '../dates/serie';
import { extraireMasseOrigine } from '../v1/stock/stock';
import { formeRemarque, lireRemarque } from './remarques';

const SANS = { lieuxStockage: [] as string[] };
const lire = (r: string | null, lieux: string[] = []) => lireRemarque(r, { lieuxStockage: lieux });
const un = (r: string, lieux: string[] = []) => {
  const l = lire(r, lieux);
  expect(l.fragments).toHaveLength(1);
  return l.fragments[0]!;
};

describe('lireRemarque : motifs', () => {
  it("masse d'origine en g et en kg", () => {
    expect(un("Masse triée d'origine (fiche de réception) : 1 250,5 g").valeur).toEqual({
      type: 'masse',
      grammes: 1250.5,
    });
    expect(un("Masse triée d'origine (fiche de réception) : 2,5 kg").valeur).toEqual({
      type: 'masse',
      grammes: 2500,
    });
  });

  it('cohérent avec extraireMasseOrigine', () => {
    const exemples = [
      '12 g',
      '0,5 g',
      '3 kg',
      '1,25 kg',
      '1000 g',
      '250 g',
      '75,5 g',
      '2 kg',
      '10 g',
      '999 g',
    ];
    for (const e of exemples) {
      const r = `Masse triée d'origine (fiche de réception) : ${e}`;
      const f = un(r).valeur;
      expect(f.type === 'masse' ? f.grammes : null).toBeCloseTo(extraireMasseOrigine(r) ?? -1, 6);
    }
  });

  it('sorties antérieures, sacs', () => {
    expect(un('Sorties notées avant juin 2026 : 40 g').valeur).toEqual({
      type: 'masse',
      grammes: 40,
    });
    expect(un('3 sacs').valeur).toEqual({ type: 'entier', n: 3 });
    expect(un('1 sac').valeur).toEqual({ type: 'entier', n: 1 });
  });

  it('lieu de stockage avec contexte seulement', () => {
    expect(un('stocké en Armoire Test', ['Armoire Test']).valeur).toEqual({
      type: 'texte',
      texte: 'Armoire Test',
    });
    expect(un('rangé armoire test', ['Armoire Test']).valeur).toEqual({
      type: 'texte',
      texte: 'Armoire Test',
    });
    expect(lire('stocké en Armoire Test').fragments).toHaveLength(0);
  });

  it('ancien numéro', () => {
    expect(un('ancien n° : ORG-123').valeur).toEqual({ type: 'texte', texte: 'ORG-123' });
    expect(un('Ancien numéro de lot ORG/45.').valeur).toEqual({ type: 'texte', texte: 'ORG/45' });
  });

  it('test de germination et comptage', () => {
    expect(un('test de germination du 12/03/2025 : 85 %').valeur).toEqual({
      type: 'test',
      date: serieDepuisIso('2025-03-12'),
      tauxFraction: 0.85,
    });
    expect(un('germination 40%').valeur).toEqual({ type: 'test', date: null, tauxFraction: 0.4 });
    expect(un('test germination 12/03/25 : 70 %').valeur).toMatchObject({
      date: serieDepuisIso('2025-03-12'),
    });
    expect(un('comptage du 01/02/2024 : 120 graines/g').valeur).toEqual({
      type: 'comptage',
      date: serieDepuisIso('2024-02-01'),
      grainesParGramme: 120,
    });
  });

  it('formes régulières de fiches : nombre de sacs libellé, tests précédents, autres comptages', () => {
    expect(un('Nombre de sacs (fiche de réception) : 4').valeur).toEqual({ type: 'entier', n: 4 });
    const sacs = lire('Nombre de sacs (fiche de réception) : 2 ; Remarque fictive');
    expect(sacs.fragments).toHaveLength(1);
    expect(sacs.reste).toBe('Remarque fictive');
    expect(un('Test germ. Précédent (12/03/2025) = 85%').valeur).toEqual({
      type: 'test',
      date: serieDepuisIso('2025-03-12'),
      tauxFraction: 0.85,
    });
    expect(un('Test germ. Précédent le 12/03/2025 = 9%').valeur).toMatchObject({
      date: serieDepuisIso('2025-03-12'),
      tauxFraction: 0.09,
    });
    expect(un('Second test germin. le 12/03/2025 : 5%').valeur).toMatchObject({
      date: serieDepuisIso('2025-03-12'),
      tauxFraction: 0.05,
    });
    expect(un('autre comptage effectué le 01/02/2024 = 150 gr/g').valeur).toEqual({
      type: 'comptage',
      date: serieDepuisIso('2024-02-01'),
      grainesParGramme: 150,
    });
    expect(lire('Test germ. Précédent (12/03/2025) = 85%').reste).toBeNull();
  });

  it('clôtures', () => {
    const c = (r: string) => un(r).valeur;
    expect(c('Éliminé (graines parasitées)')).toEqual({
      type: 'cloture',
      cloture: 'Éliminé',
      motif: 'Graines parasitées',
      fusionneDans: null,
    });
    expect(c('éliminé immature')).toMatchObject({ motif: 'Graines immatures' });
    expect(c("éliminé à l'inventaire")).toMatchObject({ motif: "Éliminé à l'inventaire" });
    expect(c('éliminé')).toMatchObject({ motif: 'Autre' });
    expect(c('fusionné avec le lot 250312')).toMatchObject({
      cloture: 'Fusionné',
      fusionneDans: '250312',
    });
    expect(c('fusionné')).toMatchObject({ cloture: 'Fusionné', fusionneDans: null });
    expect(c("introuvable à l'inventaire")).toMatchObject({ cloture: 'Introuvable' });
    expect(c('entièrement semé')).toMatchObject({ cloture: 'Épuisé (historique)' });
    expect(c('Entierement fourni')).toMatchObject({ cloture: 'Épuisé (historique)' });
  });

  it('alertes signalées et conservées', () => {
    const l = lire('ATTENTION : noté 2 fois');
    expect(l.fragments).toHaveLength(0);
    expect(l.alertes).toEqual(['ATTENTION : noté 2 fois']);
    expect(l.reste).toBe('ATTENTION : noté 2 fois');
  });

  it('remarque mêlée', () => {
    const l = lire("Masse triée d'origine (fiche de réception) : 100 g ; 3 sacs ; belle récolte.");
    expect(l.fragments.map((f) => f.motif)).toEqual(['masse_origine', 'nombre_sacs']);
    expect(l.reste).toBe('belle récolte');
  });

  it('null ou blanche', () => {
    for (const r of [null, '   ']) {
      const l = lire(r);
      expect(l.fragments).toEqual([]);
      expect(l.reste).toBeNull();
      expect(l.alertes).toEqual([]);
    }
  });

  it('formeRemarque', () => {
    expect(formeRemarque('Lot 12 : belle récolte, 3 sacs.')).toBe('a 9 : a a, 9 a.');
  });
});

describe('lireRemarque : conservation', () => {
  const gabarits = [
    "Masse triée d'origine (fiche de réception) : 12,5 g",
    'Sorties notées avant juin 2026 : 4 g',
    '3 sacs',
    'ancien n° : ORG-1',
    'test de germination du 12/03/2025 : 85 %',
    'comptage du 01/02/2024 : 120 graines/g',
    'éliminé',
    'fusionné avec le lot 250312',
    'introuvable',
    'entièrement semé',
  ];
  const libre = fc
    .stringMatching(/^[a-zéè ]{0,20}$/)
    .filter(
      (s) => !/sac|test|germ|compt|orig|limin|fusion|introuv|enti|ancien|attent|stock/.test(s),
    );
  const sep = fc.constantFrom('', ' ', ' ; ', ', ', ' - ', '. ');
  const morceau = fc.oneof(fc.constantFrom(...gabarits), libre);

  it('entrelacement exact, fragments triés sans chevauchement', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(morceau, sep), { maxLength: 6 }), (parts) => {
        const origine = parts.map(([m, s]) => m + s).join('');
        const l = lireRemarque(origine, SANS);
        let rec = '';
        l.fragments.forEach((f, i) => {
          rec += l.resteBrut[i] + f.texte;
          expect(origine.slice(f.debut, f.fin)).toBe(f.texte);
          if (i > 0) expect(f.debut).toBeGreaterThanOrEqual(l.fragments[i - 1]!.fin);
        });
        rec += l.resteBrut[l.fragments.length];
        expect(rec).toBe(origine);
        const filtre = (s: string) => s.replace(/[\s;,.\-–/]/g, '');
        expect(filtre(l.reste ?? '')).toBe(filtre(l.resteBrut.join('')));
      }),
      { numRuns: 300 },
    );
  });
});
