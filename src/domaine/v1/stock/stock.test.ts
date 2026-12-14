import { describe, expect, it } from 'vitest';
import type { Sortie } from '../../modele/types';
import {
  calculerStock,
  extraireMasseOrigine,
  indexerSortiesParLot,
  libelleStock,
  mentionsRemarque,
} from './stock';

const lot = (
  masseTrieeG: number | null,
  remarques: string | null = null,
  g: number | null = null,
) => ({
  masseTrieeG,
  grainesParGramme: g,
  remarques,
});
const so = (...p: (number | null)[]) => p.map((poidsFourniG) => ({ poidsFourniG }));
const ORIGINE = "Masse triée d'origine (fiche de réception) : 207.41 g";

describe('stock connu', () => {
  it('soustrait les sorties et calcule les graines', () => {
    expect(calculerStock(lot(1000, null, 12), so(250, 100))).toEqual({
      type: 'connu',
      restantG: 650,
      grainesDisponibles: 7800,
    });
    expect(calculerStock(lot(1000), so(250, 100))).toMatchObject({ grainesDisponibles: null });
  });
  it('arrondit au centième', () => {
    expect(calculerStock(lot(177.11), [])).toMatchObject({ restantG: 177.11 });
    expect(calculerStock(lot(0.3), so(0.1, 0.1))).toMatchObject({ restantG: 0.1 });
  });
  it('gère rectification négative et sortie nulle', () => {
    expect(calculerStock(lot(500), so(200, -10))).toMatchObject({ restantG: 310 });
    expect(calculerStock(lot(500), so(200, null))).toMatchObject({ restantG: 300 });
  });
});

describe('stock inconnu ou épuisé', () => {
  it('masse vide', () => {
    expect(calculerStock(lot(null), [])).toEqual({ type: 'inconnu', motif: 'masse_vide' });
  });
  it('masse d’origine en remarque', () => {
    expect(calculerStock(lot(0, ORIGINE), [])).toEqual({
      type: 'inconnu',
      motif: 'masse_origine_en_remarque',
      masseOrigineG: 207.41,
    });
    expect(
      calculerStock(
        lot(0, "Collecté sur le VG ; Masse triée d'origine (fiche de réception) : 2510 g"),
        [],
      ),
    ).toMatchObject({ masseOrigineG: 2510 });
  });
  it('épuisé par mention', () => {
    expect(calculerStock(lot(0, 'Eliminé - Graines parasitées'), [])).toEqual({
      type: 'epuise',
      motif: 'elimine',
    });
    expect(calculerStock(lot(0, 'Entièrement fourni au chantier'), [])).toMatchObject({
      motif: 'entierement_fourni',
    });
    expect(calculerStock(lot(0, 'ENTIEREMENT FOURNI'), [])).toMatchObject({
      motif: 'entierement_fourni',
    });
    expect(calculerStock(lot(0, 'Entièrement semé'), [])).toEqual({
      type: 'epuise',
      motif: 'entierement_seme',
    });
  });
  it('l’épuisement l’emporte sur la masse d’origine', () => {
    expect(
      calculerStock(
        lot(0, "Entièrement semé ; Masse triée d'origine (fiche de réception) : 29.47 g"),
        [],
      ),
    ).toEqual({ type: 'epuise', motif: 'entierement_seme', masseOrigineG: 29.47 });
    expect(
      calculerStock(
        lot(
          0,
          "Eliminé - graines collectées immatures ; Masse triée d'origine (fiche de réception) : 12 g",
        ),
        [],
      ),
    ).toEqual({ type: 'epuise', motif: 'elimine', masseOrigineG: 12 });
  });
  it('masse 0 sans remarque utile', () => {
    expect(calculerStock(lot(0), [])).toEqual({
      type: 'inconnu',
      motif: 'masse_zero_sans_remarque',
    });
    expect(calculerStock(lot(0, 'Autre'), [])).toEqual({
      type: 'inconnu',
      motif: 'masse_zero_sans_remarque',
    });
  });
  it('jamais de restantG hors statut connu', () => {
    for (const l of [lot(null), lot(0, ORIGINE), lot(0, 'Eliminé'), lot(0)]) {
      expect('restantG' in calculerStock(l, so(5))).toBe(false);
    }
  });
});

describe('utilitaires', () => {
  it('mentionsRemarque', () => {
    expect(
      mentionsRemarque("Entièrement semé ; Masse triée d'origine (fiche de réception) : 29.47 g"),
    ).toEqual({ epuise: 'entierement_seme', masseOrigine: true });
    expect(mentionsRemarque('Collecté sur le VG')).toEqual({ epuise: null, masseOrigine: false });
    expect(mentionsRemarque(null)).toEqual({ epuise: null, masseOrigine: false });
  });
  it('extraireMasseOrigine gère kg et virgule', () => {
    expect(extraireMasseOrigine('Masse triée d’origine (fiche) : 1,5 kg')).toBe(1500);
    expect(extraireMasseOrigine('rien')).toBeNull();
  });
  it('libelleStock', () => {
    expect(libelleStock({ type: 'connu', restantG: 1128, grainesDisponibles: 77800 })).toMatch(
      /^1[\u202f\u00a0]128 g$/,
    );
    expect(libelleStock({ type: 'inconnu', motif: 'masse_vide' })).toBe('Stock inconnu');
    expect(libelleStock({ type: 'epuise', motif: 'elimine' })).toBe('Épuisé');
  });
  it('indexerSortiesParLot groupe par numéro exact', () => {
    const mk = (numeroLot: string): Sortie => ({
      ligne: 2,
      numeroLot,
      dateSortie: null,
      poidsFourniG: 1,
      destination: null,
      remarques: null,
    });
    const idx = indexerSortiesParLot([mk('265301'), mk('265301'), mk('265302')]);
    expect(idx.get('265301')).toHaveLength(2);
    expect(idx.get('265302')).toHaveLength(1);
  });
});
