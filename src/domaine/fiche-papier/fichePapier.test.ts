import { describe, expect, it } from 'vitest';
import { BANDEAUX, NOMS_CHAMPS_PAPIER, ZONES_FICHE } from './gabarit';
import { MODE_LECTURE_DEFAUT, planDecoupe } from './planDecoupe';
import { construirePrompt } from './promptLecture';
import { schemaLecture } from './schemaLecture';

const noms = (n: number | null, mode?: 'bandeaux' | 'page') =>
  planDecoupe(1414, 2000, n, mode).map((d) => d.nom);

describe('gabarit', () => {
  it('couvre les 18 champs avec des rectangles valides', () => {
    expect(NOMS_CHAMPS_PAPIER).toHaveLength(18);
    for (const n of NOMS_CHAMPS_PAPIER) {
      const z = ZONES_FICHE[n];
      expect(z, n).toBeDefined();
      for (const v of [z.x0, z.y0, z.x1, z.y1]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
      expect(z.x0).toBeLessThan(z.x1);
      expect(z.y0).toBeLessThan(z.y1);
    }
    expect(ZONES_FICHE.masse_brute_unite).toEqual(ZONES_FICHE.masse_brute);
    expect(ZONES_FICHE.masse_triee_unite).toEqual(ZONES_FICHE.masse_triee);
  });
  it('bandeaux dans la page', () => {
    for (const r of Object.values(BANDEAUX)) {
      expect(r.x0).toBeLessThan(r.x1);
      expect(r.y0).toBeLessThan(r.y1);
      expect(r.x0).toBeGreaterThanOrEqual(0);
      expect(r.y1).toBeLessThanOrEqual(1);
    }
  });
});

describe('planDecoupe', () => {
  it('suit maxCount', () => {
    expect(MODE_LECTURE_DEFAUT).toBe('bandeaux');
    expect(noms(4)).toEqual(['gauche', 'droite', 'qualite', 'page']);
    expect(noms(7)).toEqual(['gauche', 'droite', 'qualite', 'page']);
    expect(noms(3)).toEqual(['gauche', 'droite', 'qualite']);
    expect(noms(2)).toEqual(['haut', 'qualite']);
    expect(noms(1)).toEqual(['page']);
    expect(noms(0)).toEqual([]);
    expect(noms(null)).toEqual([]);
  });
  it("mode page : la page seule, sauf s'il n'y a aucune image permise", () => {
    expect(noms(4, 'page')).toEqual(['page']);
    expect(noms(2, 'page')).toEqual(['page']);
    expect(noms(0, 'page')).toEqual([]);
  });
  it('sources bornées, sorties <= 1 Mpx et sans agrandissement', () => {
    for (const [l, h] of [
      [1414, 2000],
      [4000, 3000],
      [600, 800],
      [1, 1],
    ] as const) {
      for (const d of planDecoupe(l, h, 4)) {
        expect(d.source.x).toBeGreaterThanOrEqual(0);
        expect(d.source.y).toBeGreaterThanOrEqual(0);
        expect(d.source.x + d.source.largeur).toBeLessThanOrEqual(l);
        expect(d.source.y + d.source.hauteur).toBeLessThanOrEqual(h);
        expect(Number.isInteger(d.source.x)).toBe(true);
        expect(d.sortie.largeur * d.sortie.hauteur).toBeLessThanOrEqual(1_000_000 * 1.01);
        expect(d.sortie.largeur).toBeLessThanOrEqual(d.source.largeur);
        expect(d.sortie.hauteur).toBeLessThanOrEqual(d.source.hauteur);
      }
    }
  });
  it('une image de taille nulle ne donne rien', () => {
    expect(planDecoupe(0, 0, 4)).toEqual([]);
  });
});

describe('schemaLecture', () => {
  it('accepte un champ sûr', () => {
    const r = schemaLecture.safeParse({
      fiche_lisible: true,
      champs: { espece: { brut: 'FEX', valeur: 'FEX', confiance: 'sur' } },
    });
    expect(r.success).toBe(true);
    expect(r.data?.champs.espece).toEqual({ brut: 'FEX', valeur: 'FEX', confiance: 'sur' });
    expect(r.data?.champs.client).toBeUndefined();
  });
  it('un champ illisible n’a jamais de valeur', () => {
    const r = schemaLecture.parse({
      fiche_lisible: true,
      champs: { espece: { brut: 'x', valeur: 'y', confiance: 'illisible' } },
    });
    expect(r.champs.espece).toEqual({ brut: 'x', valeur: null, confiance: 'illisible' });
  });
  it('un champ vide ressort illisible', () => {
    const r = schemaLecture.parse({
      fiche_lisible: true,
      champs: { client: { brut: '  ', valeur: null, confiance: 'sur' } },
    });
    expect(r.champs.client?.confiance).toBe('illisible');
    expect(r.champs.client?.valeur).toBeNull();
  });
  it('une confiance inconnue devient a_verifier', () => {
    const r = schemaLecture.parse({
      fiche_lisible: true,
      champs: { site: { brut: 'a', valeur: 'a', confiance: 'très sûr' } },
    });
    expect(r.champs.site?.confiance).toBe('a_verifier');
  });
  it('fiche_lisible absent : échec', () => {
    expect(schemaLecture.safeParse({ champs: {} }).success).toBe(false);
  });
});

describe('construirePrompt', () => {
  it('cite champs, ordre des 4 images et consignes', () => {
    const p = construirePrompt(['gauche', 'droite', 'qualite', 'page']);
    for (const n of NOMS_CHAMPS_PAPIER) expect(p).toContain(n);
    expect(p).toContain('Ne devine JAMAIS');
    expect(p).toContain('UN SEUL objet JSON');
    expect(p).toContain("IMPRIMÉS devant les cases du numéro sont l'année sur 2 chiffres");
    expect(p).toContain('27 _ _ _ _');
    expect(p).toContain("ne rends jamais l'année imprimée seule");
    expect(p).toMatch(
      /1 = colonne de gauche.*2 = colonne de droite.*3 = bandeau qualité.*4 = page entière/,
    );
    expect(new TextEncoder().encode(p).length).toBeLessThan(8 * 1024);
  });
  it('une seule image', () => {
    const p = construirePrompt(['page']);
    expect(p).toContain('1 = page entière');
    expect(p).not.toContain('2 =');
  });
});
