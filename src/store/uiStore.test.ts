import { describe, expect, it } from 'vitest';
import { analyserHash } from './uiStore';

describe('analyserHash', () => {
  it('#stock/l2802 ouvre la fiche de la ligne 2802', () => {
    expect(analyserHash('#stock/l2802')).toEqual({ ecran: 'stock', ligneLot: 2802 });
  });
  it('#stock sans lot', () => {
    expect(analyserHash('#stock')).toEqual({ ecran: 'stock', ligneLot: null });
  });
  it('adresse inconnue ou lot mal formé : retour à la réception', () => {
    expect(analyserHash('#stock/lx')).toEqual({ ecran: 'reception', ligneLot: null });
    expect(analyserHash('')).toEqual({ ecran: 'reception', ligneLot: null });
  });
  it('les autres écrans restent reconnus', () => {
    expect(analyserHash('#reglages').ecran).toBe('reglages');
  });
});
