import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { lireTexte, ouvrirClasseur, regenererClasseur } from '../xlsx/zip';
import { empreinteContenu } from './contenu';

const fixture = resolve(__dirname, '..', '..', '..', 'tests', 'fixtures', 'v2', 'mini-v2.xlsx');
let bytes: Uint8Array;

beforeAll(() => {
  bytes = new Uint8Array(readFileSync(fixture));
});

describe('empreinteContenu', () => {
  it('rend un sha256 hexadécimal et un nombre de cellules positif', async () => {
    const e = await empreinteContenu(bytes);
    expect(e.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(e.cellules).toBeGreaterThan(0);
  });

  it('deux lectures donnent la même empreinte', async () => {
    expect((await empreinteContenu(bytes)).sha256).toBe((await empreinteContenu(bytes)).sha256);
  });

  it('la régénération du zip ne change pas l’empreinte (indépendante des octets)', async () => {
    const zip = await ouvrirClasseur(bytes);
    const autre = await regenererClasseur(zip, new Map());
    expect(autre).not.toEqual(bytes);
    expect((await empreinteContenu(autre)).sha256).toBe((await empreinteContenu(bytes)).sha256);
  });

  it('une cellule modifiée change l’empreinte', async () => {
    const zip = await ouvrirClasseur(bytes);
    const chemin = [...zip.parties.keys()].find((c) => c.startsWith('xl/worksheets/sheet'))!;
    let xml = lireTexte(zip, chemin);
    const cible = /<c r="A1"[^>]*><v>([0-9]+)<\/v>/.exec(xml);
    // Repli : modifier la première valeur numérique de la feuille.
    const m = cible ?? /<v>([0-9]+)<\/v>/.exec(xml);
    expect(m).not.toBeNull();
    xml = xml.replace(m![0], m![0].replace(`<v>${m![1]}</v>`, `<v>${Number(m![1]) + 1}</v>`));
    const modifie = await regenererClasseur(zip, new Map([[chemin, xml]]));
    expect((await empreinteContenu(modifie)).sha256).not.toBe(
      (await empreinteContenu(bytes)).sha256,
    );
  });
});
