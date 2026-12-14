import { describe, expect, it } from 'vitest';
import { classeurV2, lotV2 } from '../../../tests/fabriques/classeurV2';
import { calculerVue } from '../stock/vueLots';
import { rechercherLots } from './rechercherLots';

const vue = calculerVue(
  classeurV2([
    lotV2(2, { identifiant: 'EXA-264901', numeroLot: '264901', dateReception: 46300 }),
    lotV2(3, {
      identifiant: 'EXA-254902',
      numeroLot: '254902',
      dateReception: 45900,
      masseTrieeG: null,
      site: 'Site B',
    }),
  ]),
);

describe('rechercherLots', () => {
  it('requête vide : tous les lots ; filtre de statut seul', () => {
    expect(rechercherLots(vue, '', null)).toBe(vue.lots);
    const r = rechercherLots(vue, '', 'À trier');
    expect(r.map((l) => l.ligne)).toEqual([3]);
  });

  it('année, préfixe de numéro, site et identifiant', () => {
    expect(rechercherLots(vue, '2026', null).map((l) => l.ligne)).toEqual([2]);
    expect(rechercherLots(vue, '2649', null).map((l) => l.ligne)).toEqual([2]);
    expect(rechercherLots(vue, 'site b', null).map((l) => l.ligne)).toEqual([3]);
    expect(rechercherLots(vue, 'EXA-254902', null).map((l) => l.ligne)).toEqual([3]);
  });

  it('combine requête et filtre', () => {
    expect(rechercherLots(vue, 'exa', 'Disponible').map((l) => l.ligne)).toEqual([2]);
  });
});
