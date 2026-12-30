import { describe, expect, it } from 'vitest';
import { classeurV2, lotV2 } from '../../../tests/fabriques/classeurV2';
import { creerContexteStock, filtrerLots } from '../stock/filtreStock';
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

const contexte = creerContexteStock([], 46400);

describe('rechercherLots', () => {
  it('requête vide : la liste reçue, telle quelle ; filtre de statut seul', () => {
    expect(rechercherLots(vue.lots, '')).toBe(vue.lots);
    const r = rechercherLots(filtrerLots(vue.lots, { statut: 'À trier' }, contexte), '');
    expect(r.map((l) => l.ligne)).toEqual([3]);
  });

  it('garde l’ordre reçu', () => {
    const inverse = [...vue.lots].reverse();
    expect(rechercherLots(inverse, 'exa').map((l) => l.ligne)).toEqual([3, 2]);
  });

  it('année, préfixe de numéro, site et identifiant', () => {
    expect(rechercherLots(vue.lots, '2026').map((l) => l.ligne)).toEqual([2]);
    expect(rechercherLots(vue.lots, '2649').map((l) => l.ligne)).toEqual([2]);
    expect(rechercherLots(vue.lots, 'site b').map((l) => l.ligne)).toEqual([3]);
    expect(rechercherLots(vue.lots, 'EXA-254902').map((l) => l.ligne)).toEqual([3]);
  });

  it('combine requête et filtre', () => {
    const disponibles = filtrerLots(vue.lots, { statut: 'Disponible' }, contexte);
    expect(rechercherLots(disponibles, 'exa').map((l) => l.ligne)).toEqual([2]);
  });
});
