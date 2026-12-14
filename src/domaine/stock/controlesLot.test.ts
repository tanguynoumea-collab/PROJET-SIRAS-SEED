import { describe, expect, it } from 'vitest';
import { classeurV2, listesV2, lotV2, mouvementV2 } from '../../../tests/fabriques/classeurV2';
import type { LotV2, MouvementV2 } from '../modele/typesV2';
import { controlesLot } from './controlesLot';
import { calculerVue } from './vueLots';

const listes = listesV2();
function codes(lots: LotV2[], mouvements: MouvementV2[] = [], ligne = 2): string[] {
  const vue = calculerVue(classeurV2(lots, mouvements, [], listes));
  return controlesLot(vue.parLigne.get(ligne)!, listes).map((c) => c.code);
}

describe('controlesLot', () => {
  it('lot propre : aucun contrôle', () => {
    expect(codes([lotV2(2, { numeroLot: '260101' })])).toEqual([]);
  });

  it('identifiant en double', () => {
    expect(
      codes([
        lotV2(2, { identifiant: 'EXA-1', numeroLot: '260101' }),
        lotV2(3, { identifiant: 'exa-1', numeroLot: '260102' }),
      ]),
    ).toEqual(['identifiant_double']);
  });

  it('numéro hors format', () => {
    expect(codes([lotV2(2, { numeroLot: 'abc' })])).toEqual(['numero_hors_format']);
  });

  it('espèce absente ou hors liste', () => {
    expect(codes([lotV2(2, { numeroLot: '260101', espece: null })])).toEqual(['espece_absente']);
    expect(codes([lotV2(2, { numeroLot: '260101', espece: 'Autre sp.' })])).toEqual([
      'espece_hors_liste',
    ]);
  });

  it('commune et site hors liste', () => {
    expect(codes([lotV2(2, { numeroLot: '260101', commune: 'Ailleurs', site: 'Site Z' })])).toEqual(
      ['commune_hors_liste', 'site_hors_liste'],
    );
  });

  it('restant négatif', () => {
    expect(
      codes(
        [lotV2(2, { identifiant: 'EXA-1', numeroLot: '260101', masseTrieeG: 100 })],
        [mouvementV2(2, { identifiant: 'EXA-1', masseG: 150 })],
      ),
    ).toEqual(['restant_negatif']);
  });

  it('masse triée supérieure à la masse brute', () => {
    expect(codes([lotV2(2, { numeroLot: '260101', masseBruteG: 100, masseTrieeG: 200 })])).toEqual([
      'triee_superieure_brute',
    ]);
  });
});
