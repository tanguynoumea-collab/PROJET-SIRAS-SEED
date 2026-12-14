import { describe, expect, it } from 'vitest';
import { arrondirCentieme, analyserPoids } from './masse';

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
