import { describe, expect, it } from 'vitest';
import { dateUtcVersSerie } from '../dates/serie';
import { controlerNumeroLot, nettoyerNumeroLot } from './numeroLotFiche';

const s = (a: number, m: number, j: number) => dateUtcVersSerie(new Date(Date.UTC(a, m - 1, j)));
const REC = s(2026, 12, 2); // semaine ISO 49 de 2026
const base = (extra: Partial<Parameters<typeof controlerNumeroLot>[0]> = {}) =>
  controlerNumeroLot({
    texte: '264903',
    origine: 'lu',
    dateReception: REC,
    numerosBase: [],
    numerosFile: [],
    ...extra,
  });
const codes = (r: ReturnType<typeof base>) => r.problemes.map((p) => p.code);

describe('controlerNumeroLot', () => {
  it('accepte un numéro lu avec séparateurs', () => {
    const r = base({ texte: '26 49 03' });
    expect(r.numero).toBe('264903');
    expect(r.problemes).toEqual([]);
  });

  it('signale le hors format (semaine 99) et propose le suivant', () => {
    const r = base({ texte: '269903' });
    expect(codes(r)).toEqual(['hors_format']);
    expect(r.numero).toBeNull();
    expect(r.numeroPropose).toBe('264901');
  });

  it('numéro illisible : brut visible, proposition et action', () => {
    const r = base({ texte: '261S04' });
    expect(r.problemes[0]?.code).toBe('hors_format');
    expect(r.problemes[0]?.message).toContain('261S04');
    expect(r.problemes[0]?.action).toEqual({ libelle: 'Utiliser 264901', valeur: '264901' });
  });

  it("année civile contre ISO en fin d'année : avertissement", () => {
    const r = base({ texte: '270101', dateReception: s(2027, 1, 1) });
    expect(codes(r)).toEqual(['annee_formule_civile']);
    expect(r.numero).toBe('270101');
  });

  it('autre année : erreur', () => {
    expect(codes(base({ texte: '254903' }))).toEqual(['annee_incoherente']);
  });

  it('semaine différente : avertissement', () => {
    expect(codes(base({ texte: '264803' }))).toEqual(['semaine_differente']);
  });

  it('doublon dans la base et dans la file', () => {
    const b = base({ numerosBase: ['264903'] });
    expect(b.problemes[0]).toMatchObject({ code: 'doublon', gravite: 'erreur' });
    expect(b.problemes[0]?.message).toBe('Le numéro 264903 existe déjà dans votre base.');
    expect(b.problemes[0]?.action?.libelle).toBe('Utiliser le numéro suivant');
    expect(codes(base({ numerosFile: ['264903'] }))).toEqual(['doublon']);
  });

  it('numéro vide ou origine propose : numéro suivant', () => {
    const r = base({ texte: '', origine: 'propose', numerosBase: ['264901', '264902'] });
    expect(r.numero).toBe('264903');
    expect(codes(r)).toEqual(['numero_propose']);
    expect(base({ texte: undefined }).numero).toBe('264901');
  });

  it('deux fiches de la même semaine : rangs consécutifs', () => {
    const premiere = base({ texte: '', origine: 'propose' });
    const seconde = base({ texte: '', origine: 'propose', numerosFile: [premiere.numero!] });
    expect([premiere.numero, seconde.numero]).toEqual(['264901', '264902']);
  });

  it('rangs épuisés : erreur nommée', () => {
    const tous = Array.from({ length: 99 }, (_, i) => `2649${String(i + 1).padStart(2, '0')}`);
    const r = base({ texte: '', origine: 'propose', numerosBase: tous });
    expect(codes(r)).toContain('rangs_epuises');
    expect(r.numero).toBeNull();
  });

  it('sans date de réception : pas de proposition', () => {
    const r = base({ texte: '', dateReception: null });
    expect(r.numero).toBeNull();
    expect(r.numeroPropose).toBeNull();
  });
});

describe('nettoyerNumeroLot (07.3 D-03)', () => {
  it('retire espaces, points et tirets', () => {
    expect(nettoyerNumeroLot(' 26 49 05 ')).toBe('264905');
    expect(nettoyerNumeroLot('26.49-05')).toBe('264905');
  });

  it('rend une chaîne vide pour un texte absent ou blanc', () => {
    expect(nettoyerNumeroLot(undefined)).toBe('');
    expect(nettoyerNumeroLot('   ')).toBe('');
  });
});
