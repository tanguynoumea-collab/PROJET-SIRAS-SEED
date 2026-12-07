import { describe, expect, it } from 'vitest';
import { preparerArchive, preparerImagesLecture } from './preparer';
import { creerFauxMoteur } from './fauxMoteur';
import { ErreurPhoto, type MoteurImage } from './moteurImage';

const jpeg = () =>
  new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])]);
const heic = () => {
  const o = new Uint8Array(16);
  o.set([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63], 0);
  return new Blob([o]);
};

describe('preparerArchive', () => {
  it('réduit 4000 x 3000 à 2000 x 1500 en JPEG 0,82', async () => {
    const m = creerFauxMoteur({ largeur: 4000, hauteur: 3000 });
    const a = await preparerArchive(m, jpeg());
    expect(m.appels).toHaveLength(1);
    expect(m.appels[0]!.sortie).toEqual({ largeur: 2000, hauteur: 1500 });
    expect(m.appels[0]!.qualite).toBe(0.82);
    expect(a.octets).toBe(a.blob.size);
    expect([a.largeur, a.hauteur]).toEqual([2000, 1500]);
  });

  it('archive sous 900 Ko : un seul rendu', async () => {
    const m = creerFauxMoteur({ largeur: 4000, hauteur: 3000, octets: [650_000] });
    const a = await preparerArchive(m, jpeg());
    expect(m.appels.map((x) => x.qualite)).toEqual([0.82]);
    expect(a.octets).toBe(650_000);
  });

  it('archive trop lourde : réencodée à 0,72, côté inchangé', async () => {
    const m = creerFauxMoteur({ largeur: 4000, hauteur: 3000, octets: [1_150_000, 820_000] });
    const a = await preparerArchive(m, jpeg());
    expect(m.appels.map((x) => x.qualite)).toEqual([0.82, 0.72]);
    expect(a.octets).toBe(820_000);
    for (const x of m.appels) expect(x.sortie).toEqual({ largeur: 2000, hauteur: 1500 });
  });

  it('toujours trop lourde : deux essais au plus (0,72 puis 0,62), puis le dernier rendu', async () => {
    const m = creerFauxMoteur({ largeur: 4000, hauteur: 3000, octets: [1_400_000] });
    const a = await preparerArchive(m, jpeg());
    expect(m.appels.map((x) => x.qualite)).toEqual([0.82, 0.72, 0.62]);
    expect(a.octets).toBe(1_400_000);
    expect([a.largeur, a.hauteur]).toEqual([2000, 1500]);
  });

  it('refuse un HEIC avant décodage', async () => {
    let decode = 0;
    const m: MoteurImage = {
      decoder: () => {
        decode++;
        return Promise.reject(new Error('non'));
      },
    };
    await expect(preparerArchive(m, heic())).rejects.toMatchObject({ code: 'heic' });
    expect(decode).toBe(0);
  });

  it('refuse un format inconnu et propage une photo illisible', async () => {
    const m = creerFauxMoteur();
    await expect(preparerArchive(m, new Blob(['texte simple et long']))).rejects.toMatchObject({
      code: 'format_inconnu',
    });
    await expect(
      preparerArchive(creerFauxMoteur({ erreur: 'illisible' }), jpeg()),
    ).rejects.toBeInstanceOf(ErreurPhoto);
  });

  it('ferme la photo même si le rendu échoue', async () => {
    let ferme = 0;
    const m: MoteurImage = {
      decoder: () =>
        Promise.resolve({
          largeur: 10,
          hauteur: 10,
          rendre: () => Promise.reject(new ErreurPhoto('encodage')),
          fermer: () => {
            ferme++;
          },
        }),
    };
    await expect(preparerArchive(m, jpeg())).rejects.toMatchObject({ code: 'encodage' });
    expect(ferme).toBe(1);
  });
});

describe('preparerImagesLecture', () => {
  it('rend 4 bandeaux dans l’ordre, qualité 0,85', async () => {
    const m = creerFauxMoteur();
    const r = await preparerImagesLecture(m, jpeg(), 4);
    expect(r.noms).toEqual(['gauche', 'droite', 'qualite', 'page']);
    expect(r.images).toHaveLength(4);
    expect(m.appels.every((a) => a.qualite === 0.85)).toBe(true);
  });
  it('2 images : haut et qualité', async () => {
    const r = await preparerImagesLecture(creerFauxMoteur(), jpeg(), 2);
    expect(r.noms).toEqual(['haut', 'qualite']);
  });
  it('maxCount null : rejet', async () => {
    await expect(preparerImagesLecture(creerFauxMoteur(), jpeg(), null)).rejects.toThrow();
  });
});
