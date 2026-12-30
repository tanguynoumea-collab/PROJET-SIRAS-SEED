import { describe, expect, it } from 'vitest';
import {
  attributsV2,
  classeurV2,
  lotV2,
  mouvementV2,
  testV2,
} from '../../../tests/fabriques/classeurV2';
import { dateUtcVersSerie } from '../dates/serie';
import type { AttributsEspece, LotV2 } from '../modele/typesV2';
import { calculerSynthese } from '../stock/syntheseStock';
import type { Carte } from '../stock/syntheseTypes';
import { calculerVue } from '../stock/vueLots';
import { construireFicheEspece, ligneEspeceDuLot, suivanteARenseigner } from './ficheEspece';

const jour = (a: number, m: number, j: number): number =>
  dateUtcVersSerie(new Date(Date.UTC(a, m - 1, j)));
const AUJ = jour(2026, 6, 15);

// Espèces inventées.
const A = 'Exemplum montanum';
const B = 'Silva specimen';
const C = 'Folium fictum';
const D = 'Ramus exemplaris';
const E = 'Semen notum';

const renseigne = <T>(v: T) => ({ etat: 'renseigne', valeur: v }) as const;
const illisible = { etat: 'illisible', texte: 'abc' } as const;
const seuil = (g: number) => ({ seuilMinimal: renseigne(g) });

function base(lots: LotV2[], attributs: AttributsEspece[]) {
  const vue = calculerVue(
    classeurV2(
      lots,
      [
        mouvementV2(2, { identifiant: 'EXA-250002', masseG: 20 }),
        mouvementV2(3, { identifiant: 'EXA-250004', porteSur: 'brut', masseG: 100 }),
      ],
      [
        testV2(2, { identifiant: 'EXA-250002' }),
        testV2(3, {
          identifiant: 'EXA-250002',
          type: 'germination',
          grainesParGramme: null,
          tauxGermination: 0.5,
          date: jour(2026, 1, 10),
        }),
      ],
      undefined,
      attributs,
    ),
  );
  return { vue, attributs, synthese: calculerSynthese(vue, attributs, AUJ) };
}

function valeur<T>(c: Carte<T>): T {
  if (!c.ok) throw new Error('Carte en échec');
  return c.valeur;
}

const attributs = [
  attributsV2(2, A, seuil(2000)),
  attributsV2(3, B, seuil(10)),
  attributsV2(4, C, seuil(10)),
  attributsV2(5, D, seuil(10)),
  attributsV2(6, E, { seuilMinimal: illisible }),
  // Nom répété : seule la première ligne compte.
  attributsV2(7, 'EXEMPLUM  MONTANUM', { famille: renseigne('Autre') }),
];
const lots = [
  lotV2(2),
  lotV2(3),
  lotV2(4, { masseTrieeG: null }),
  lotV2(5, { masseTrieeG: null, masseBruteG: null }),
  lotV2(6, { cloture: 'Éliminé' }),
  lotV2(7, { espece: B }),
  lotV2(8, { espece: C, masseTrieeG: null }),
  lotV2(9, { espece: E, cloture: 'Éliminé' }),
  lotV2(10, { espece: 'Ignota extranea' }),
];

describe('fiche et tableau de bord (D-14)', () => {
  const { vue, synthese } = base(lots, attributs);
  const stock = valeur(synthese.stock);
  const sous = valeur(synthese.sousSeuil).sous;

  it('la base fictive couvre lots, épuisés, sans lot et sous le seuil', () => {
    expect(stock.toutes.map((l) => l.lots).sort()).toEqual([0, 0, 1, 1, 4]);
    expect(sous.map((l) => l.espece).sort()).toEqual([A, C, D]);
  });

  it.each(stock.toutes)('$espece : mêmes nombres que « Stock par espèce »', (ligne) => {
    expect(construireFicheEspece(vue, attributs, ligne.ligne)!.stock).toEqual(ligne);
  });

  it.each(sous)('$espece : mêmes nombres que « Sous le seuil »', (l) => {
    const fiche = construireFicheEspece(vue, attributs, l.ligne)!;
    const { trieG, seuilG, rapport, aVerifier } = l;
    expect(fiche.seuil).toEqual({ trieG, seuilG, rapport, aVerifier, sous: true });
  });
});

describe('construireFicheEspece', () => {
  const { vue } = base(lots, attributs);
  const fiche = (ligne: number) => construireFicheEspece(vue, attributs, ligne);

  it('rend null pour une ligne inconnue', () => {
    expect(fiche(99)).toBeNull();
  });

  it('ne garde que les lots en stock, dans l’ordre du Stock, et compte tous les statuts', () => {
    const f = fiche(2)!;
    expect(f.lots.map((l) => l.ligne)).toEqual(vue.lots.map((l) => l.ligne).filter((n) => n <= 5));
    expect(f.lotsTous).toBe(5);
    expect(fiche(6)).toMatchObject({ lots: [], lotsTous: 1 });
    expect(fiche(5)).toMatchObject({ lots: [], lotsTous: 0 });
  });

  it('n’a pas de seuil s’il est illisible ou non renseigné, et dit quand il est atteint', () => {
    expect(fiche(6)!.seuil).toBeNull();
    const sans = base(lots, [attributsV2(2, A)]);
    expect(construireFicheEspece(sans.vue, sans.attributs, 2)!.seuil).toBeNull();
    const atteint = fiche(3)!.seuil!;
    expect(atteint.sous).toBe(false);
    expect(atteint.rapport).toBeGreaterThanOrEqual(1);
  });

  it('suit la première ligne d’un nom répété', () => {
    expect(fiche(7)).toEqual(fiche(2));
    expect(fiche(7)!.attributs.ligne).toBe(2);
  });
});

describe('espèce suivante à renseigner (D-18)', () => {
  // Ordre de « Stock par espèce » : avec lot disponible (A, 3 lots ; D puis B, 1 lot chacun), puis sans (C).
  const liste = (extra: Record<string, Partial<AttributsEspece>> = {}) =>
    [A, B, C, D, E].map((nom, i) => attributsV2(i + 2, nom, extra[nom]));
  const enStock = [
    lotV2(2),
    lotV2(3),
    lotV2(4),
    lotV2(5, { espece: B }),
    lotV2(6, { espece: C, masseTrieeG: null }),
    lotV2(7, { espece: D }),
  ];
  const suivante = (courante: number, a: AttributsEspece[] = liste()) =>
    suivanteARenseigner(valeur(base(enStock, a).synthese.stock), a, courante);
  const faite = { port: renseigne('Arbre') };

  it('suit l’ordre du tableau de bord, puis repart du début', () => {
    expect([suivante(2), suivante(3), suivante(5), suivante(4)]).toEqual([5, 4, 3, 2]);
  });

  it('saute une espèce dont un attribut est renseigné, pas une durée illisible', () => {
    expect(suivante(2, liste({ [D]: faite }))).toBe(3);
    expect(suivante(2, liste({ [D]: { dureeConservation: illisible } }))).toBe(5);
  });

  it('part du début quand l’espèce courante n’a aucun lot en stock', () => {
    expect(suivante(6)).toBe(2);
    expect(suivante(6, liste({ [A]: faite }))).toBe(5);
  });

  it('exclut la courante et rend null quand il ne reste rien', () => {
    const tout = { [B]: faite, [C]: faite, [D]: faite };
    expect(suivante(2, liste(tout))).toBeNull();
    expect(suivante(6, liste({ [A]: faite, ...tout }))).toBeNull();
  });

  it('une ligne répétée vaut la première ligne du nom', () => {
    expect(suivante(7, [...liste(), attributsV2(7, A)])).toBe(5);
  });
});

describe('ligneEspeceDuLot (D-19)', () => {
  it('rend la première ligne du nom, ou null hors liste', () => {
    expect(ligneEspeceDuLot(attributs, 'exemplum montanum')).toBe(2);
    expect(ligneEspeceDuLot(attributs, 'ignota extranea')).toBeNull();
    expect(ligneEspeceDuLot(attributs, '')).toBeNull();
  });
});
