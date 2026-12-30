// « Seuil à vérifier » : tout lot dont la masse triée n'est pas connue peut changer le résultat.
import { describe, expect, it } from 'vitest';
import { classeurV2, lotV2 } from '../../../tests/fabriques/classeurV2';
import type { LotV2 } from '../modele/typesV2';
import { mesurerSeuil } from './stockEspece';
import { calculerVue } from './vueLots';

const A_TRIER: Partial<LotV2> = { masseTrieeG: null };
const MASSE_INCONNUE: Partial<LotV2> = { masseBruteG: null, masseTrieeG: null };

/** Un lot disponible de 500 g, plus les lots donnés, mesurés contre un seuil de 800 g. */
function mesurer(...autres: Partial<LotV2>[]) {
  const lots = [{}, ...autres].map((extra, i) => lotV2(i + 2, extra));
  return mesurerSeuil(800, calculerVue(classeurV2(lots)).lots);
}

describe('mesurerSeuil : aVerifier', () => {
  it('des lots disponibles seuls : rien à vérifier', () => {
    expect(mesurer({ masseTrieeG: 100 })).toEqual({
      trieG: 600,
      seuilG: 800,
      rapport: 0.75,
      sous: true,
      aVerifier: false,
    });
  });

  it('un lot à trier : à vérifier', () => {
    expect(mesurer(A_TRIER)).toMatchObject({ trieG: 500, sous: true, aVerifier: true });
  });

  it('un lot de masse inconnue, sans aucun lot à trier : à vérifier', () => {
    expect(mesurer(MASSE_INCONNUE)).toMatchObject({ trieG: 500, sous: true, aVerifier: true });
  });
});
