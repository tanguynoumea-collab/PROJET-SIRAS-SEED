import { describe, expect, it } from 'vitest';
import { champCsv } from './csv';

describe('champCsv', () => {
  it('neutralise les débuts de formule par une apostrophe', () => {
    expect(champCsv('=SOMME(A1)')).toBe("'=SOMME(A1)");
    expect(champCsv('-5 sacs')).toBe("'-5 sacs");
    expect(champCsv('+33')).toBe("'+33");
    expect(champCsv('@cmd')).toBe("'@cmd");
    expect(champCsv('\tx')).toBe("'\tx");
  });
  it('met entre guillemets un champ neutralisé qui commence par un retour chariot', () => {
    expect(champCsv('\rx')).toBe('"\'\rx"');
  });
  it('échappe séparateur et guillemets', () => {
    expect(champCsv('a;b')).toBe('"a;b"');
    expect(champCsv('dit "oui"')).toBe('"dit ""oui"""');
    expect(champCsv('texte')).toBe('texte');
    expect(champCsv('')).toBe('');
  });
  it('neutralise puis met entre guillemets', () => {
    expect(champCsv('=a;b')).toBe('"\'=a;b"');
  });
});
