import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ENTREES_BUILD,
  MESSAGE_PUBLICATION_A_JOUR,
  MESSAGE_PUBLICATION_PERIMEE,
  MESSAGE_SANS_EMPREINTE,
  calculerEmpreinte,
  lireEntreesBuild,
  verdictPublication,
} from './empreinte-publication.mjs';

const octets = (texte: string) => new TextEncoder().encode(texte);
const A = { chemin: 'a.ts', contenu: octets('alpha') };
const B = { chemin: 'b.ts', contenu: octets('beta') };

const dossiers: string[] = [];
afterEach(() => {
  for (const d of dossiers.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fabriquer(sans?: string): string {
  const racine = mkdtempSync(join(tmpdir(), 'siras-empreinte-'));
  dossiers.push(racine);
  const chemins = [
    ...ENTREES_BUILD.fichiers.filter((c) => c !== sans),
    'src/a.ts',
    'src/sous/b.tsx',
    'src/a.test.ts',
    'src/sous/b.test.tsx',
  ];
  for (const c of chemins) {
    mkdirSync(dirname(join(racine, c)), { recursive: true });
    writeFileSync(join(racine, c), `contenu de ${c}\n`);
  }
  return racine;
}

describe('calculerEmpreinte', () => {
  it('rend sha256, 64 hexadécimaux et le nombre de fichiers', () => {
    const e = calculerEmpreinte([A, B]);
    expect(e.algorithme).toBe('sha256');
    expect(e.valeur).toMatch(/^[0-9a-f]{64}$/);
    expect(e.fichiers).toBe(2);
  });

  it("ignore l'ordre des fichiers", () => {
    expect(calculerEmpreinte([A, B]).valeur).toBe(calculerEmpreinte([B, A]).valeur);
  });

  it('tient CRLF et LF pour équivalents', () => {
    const crlf = [{ chemin: 'x.ts', contenu: octets('x\r\ny\r\n') }];
    const lf = [{ chemin: 'x.ts', contenu: octets('x\ny\n') }];
    expect(calculerEmpreinte(crlf).valeur).toBe(calculerEmpreinte(lf).valeur);
  });

  it('change quand un octet change', () => {
    const autre = { chemin: 'a.ts', contenu: octets('alphb') };
    expect(calculerEmpreinte([autre, B]).valeur).not.toBe(calculerEmpreinte([A, B]).valeur);
  });

  it('change quand le chemin change', () => {
    const autre = { chemin: 'c.ts', contenu: A.contenu };
    expect(calculerEmpreinte([autre, B]).valeur).not.toBe(calculerEmpreinte([A, B]).valeur);
  });

  it('change quand un fichier est ajouté', () => {
    const avant = calculerEmpreinte([A]);
    const apres = calculerEmpreinte([A, B]);
    expect(apres.valeur).not.toBe(avant.valeur);
    expect(apres.fichiers).toBe(avant.fichiers + 1);
  });

  it('refuse deux fichiers au même chemin', () => {
    expect(() => calculerEmpreinte([A, A])).toThrow(/en double/);
  });
});

describe('lireEntreesBuild', () => {
  it('liste triée, chemins en /, tests exclus, public/ facultatif', () => {
    const racine = fabriquer();
    const chemins = lireEntreesBuild(racine).map((e) => e.chemin);
    expect(chemins).toEqual([...chemins].sort());
    expect(chemins).toContain('src/a.ts');
    expect(chemins).toContain('src/sous/b.tsx');
    expect(chemins).not.toContain('src/a.test.ts');
    expect(chemins).not.toContain('src/sous/b.test.tsx');
    expect(chemins.some((c) => c.startsWith('public/'))).toBe(false);
    expect(chemins).toHaveLength(ENTREES_BUILD.fichiers.length + 2);
  });

  it('inclut public/ quand il existe', () => {
    const racine = fabriquer();
    mkdirSync(join(racine, 'public'));
    writeFileSync(join(racine, 'public', 'logo.svg'), '<svg/>');
    expect(lireEntreesBuild(racine).map((e) => e.chemin)).toContain('public/logo.svg');
  });

  it('refuse une entrée obligatoire absente', () => {
    const racine = fabriquer('vite.config.ts');
    expect(() => lireEntreesBuild(racine)).toThrow(/vite\.config\.ts/);
  });
});

describe('verdictPublication', () => {
  const e = calculerEmpreinte([A]);
  const manifeste = { note: 'n' };

  it('ok quand les empreintes concordent', () => {
    expect(verdictPublication({ ...manifeste, empreinte: e }, e)).toEqual({
      ok: true,
      message: MESSAGE_PUBLICATION_A_JOUR,
    });
  });

  it('refuse un manifeste sans empreinte ou nul', () => {
    const attendu = { ok: false, message: MESSAGE_SANS_EMPREINTE };
    expect(verdictPublication(manifeste, e)).toEqual(attendu);
    expect(verdictPublication(null, e)).toEqual(attendu);
  });

  it('refuse une empreinte différente', () => {
    const autre = calculerEmpreinte([B]);
    expect(verdictPublication({ ...manifeste, empreinte: autre }, e)).toEqual({
      ok: false,
      message: MESSAGE_PUBLICATION_PERIMEE,
    });
  });
});
