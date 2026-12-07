import { describe, expect, it } from 'vitest';
import { calculerEchelle, tailleBandeau } from './echelle';
import { creerFauxMoteur } from './fauxMoteur';
import { detecterFormat } from './formats';
import { ErreurPhoto } from './moteurImage';

const octets = (...n: number[]) => new Uint8Array(n);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

describe('detecterFormat', () => {
  it('reconnaît JPEG, PNG et WebP', () => {
    expect(detecterFormat(octets(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg');
    expect(detecterFormat(octets(0x89, 0x50, 0x4e, 0x47, 0x0d))).toBe('png');
    expect(detecterFormat(octets(...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WEBP')))).toBe('webp');
  });
  it('reconnaît HEIC par ftyp et ses marques', () => {
    for (const m of ['heic', 'heix', 'hevc', 'mif1', 'msf1']) {
      expect(detecterFormat(octets(0, 0, 0, 24, ...ascii('ftyp'), ...ascii(m)))).toBe('heic');
    }
  });
  it('rend inconnu pour le vide et le reste', () => {
    expect(detecterFormat(octets())).toBe('inconnu');
    expect(detecterFormat(octets(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12))).toBe('inconnu');
    expect(detecterFormat(octets(0, 0, 0, 24, ...ascii('ftyp'), ...ascii('mp42')))).toBe('inconnu');
    expect(detecterFormat(octets(...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WAVE')))).toBe('inconnu');
  });
});

describe('calculerEchelle', () => {
  it('réduit sans jamais agrandir', () => {
    expect(calculerEchelle(4000, 3000, 2000)).toBe(0.5);
    expect(calculerEchelle(1200, 900, 2000)).toBe(1);
  });
});

describe('tailleBandeau', () => {
  it('vise environ 1 Mpx', () => {
    const t = tailleBandeau(2000, 1000);
    expect(t.largeur).toBe(1414);
    expect(t.hauteur).toBe(707);
  });
  it('ne grossit jamais et reste au moins à 1 px', () => {
    expect(tailleBandeau(800, 600)).toEqual({ largeur: 800, hauteur: 600 });
    const t = tailleBandeau(0.2, 0.2);
    expect(t.largeur).toBeGreaterThanOrEqual(1);
    expect(t.hauteur).toBeGreaterThanOrEqual(1);
  });
});

describe('creerFauxMoteur', () => {
  it('décode en 1414 x 2000 et enregistre les rendus', async () => {
    const moteur = creerFauxMoteur();
    const photo = await moteur.decoder(new Blob([]));
    expect([photo.largeur, photo.hauteur]).toEqual([1414, 2000]);
    const blob = await photo.rendre(
      { x: 0, y: 0, largeur: 10, hauteur: 10 },
      { largeur: 5, hauteur: 5 },
      0.85,
    );
    expect(blob.type).toBe('image/jpeg');
    expect(blob.size).toBeGreaterThan(0);
    expect(moteur.appels).toHaveLength(1);
    expect(moteur.appels[0]?.qualite).toBe(0.85);
  });
  it('rejette avec ErreurPhoto heic', async () => {
    const moteur = creerFauxMoteur({ erreur: 'heic' });
    const e = await moteur.decoder(new Blob([])).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ErreurPhoto);
    expect((e as ErreurPhoto).code).toBe('heic');
    expect((e as ErreurPhoto).message).toContain('HEIC');
  });
});
