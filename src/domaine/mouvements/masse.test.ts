import { describe, expect, it } from 'vitest';
import { arrondirCentieme, analyserPoids } from './masse';
import { valeursLigneSortie } from '../sorties/valeurs';

describe('analyserPoids', () => {
  it('lit la virgule et le point', () => {
    expect(analyserPoids('12,5')).toBe(12.5);
    expect(analyserPoids('12.5')).toBe(12.5);
    expect(analyserPoids(' 250 ')).toBe(250);
    expect(analyserPoids('0,125')).toBe(0.13);
    expect(analyserPoids('0')).toBe(0);
  });
  it('refuse le reste', () => {
    for (const t of ['1 000', '1e3', '-5', '', 'abc', '12,5 g'])
      expect(analyserPoids(t)).toBeNull();
  });
  it('arrondit au centième', () => {
    expect(arrondirCentieme(0.1 + 0.2)).toBe(0.3);
  });
});

describe('valeursLigneSortie', () => {
  it('écrit 4 clés, numéro en texte', () => {
    const v = valeursLigneSortie({
      numeroLot: '252401',
      dateSerie: 46363,
      poidsG: 12.5,
      destination: 'Pépinière',
      remarque: null,
    });
    expect(Object.keys(v)).toHaveLength(4);
    expect(v['Numéro de lot']).toEqual({ type: 'texte', valeur: '252401' });
    expect(v['Date de sortie']).toEqual({ type: 'date', serie: 46363 });
  });
  it('omet destination et remarque vides, garde un poids négatif', () => {
    const v = valeursLigneSortie({
      numeroLot: '252401',
      dateSerie: 46363,
      poidsG: -20,
      destination: '  ',
      remarque: '',
    });
    expect(Object.keys(v)).toHaveLength(3);
    expect(v['Poids fourni (g)']).toEqual({ type: 'nombre', valeur: -20 });
  });
});
