import { describe, expect, it } from 'vitest';
import { normaliserRemarque } from '../stock/stock';
import { normaliserTexte } from './normaliser';

describe('normalisation', () => {
  it('normalise accents, casse, apostrophes et espaces', () => {
    expect(normaliserTexte('Agathis  Lanceolata’s')).toBe("agathis lanceolata's");
    expect(normaliserRemarque('Éliminé')).toBe('elimine');
  });
});
