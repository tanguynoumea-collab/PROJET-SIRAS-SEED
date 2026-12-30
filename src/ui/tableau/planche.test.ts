import { describe, expect, it } from 'vitest';
import { disposerSachets, HAUTEUR, LARGEUR } from './planche';

describe('disposerSachets', () => {
  it('un seul lot disponible : un sachet plein à l’origine', () => {
    expect(disposerSachets(1, 0, 0)).toEqual({
      sachets: [{ x: 0, y: 0, etat: 'plein' }],
      largeur: LARGEUR,
      hauteur: HAUTEUR,
    });
  });

  it('range les disponibles, puis les lots à trier, puis les masses inconnues', () => {
    expect(disposerSachets(2, 1, 1).sachets.map((s) => s.etat)).toEqual([
      'plein',
      'plein',
      'moitie',
      'vide',
    ]);
  });

  it('écarte chaque dizaine de 4 px de plus', () => {
    const { sachets } = disposerSachets(11, 0, 0);
    expect(sachets[9]?.x).toBe(72);
    expect(sachets[10]?.x).toBe(84);
  });

  it('passe à la ligne après 30 sachets', () => {
    const { sachets, hauteur } = disposerSachets(31, 0, 0);
    expect(sachets[30]).toEqual({ x: 0, y: 14, etat: 'plein' });
    expect(hauteur).toBe(24);
  });

  it('157 lots : six lignes, aucun tronqué', () => {
    const { sachets, largeur, hauteur } = disposerSachets(100, 37, 20);
    expect(sachets).toHaveLength(157);
    expect(new Set(sachets.map((s) => s.y)).size).toBe(6);
    expect(largeur).toBeLessThanOrEqual(248);
    expect(hauteur).toBe(80);
    expect(Math.max(...sachets.map((s) => s.x + LARGEUR))).toBe(largeur);
  });

  it('aucun lot : rien à dessiner', () => {
    expect(disposerSachets(0, 0, 0)).toEqual({ sachets: [], largeur: 0, hauteur: 0 });
  });
});
