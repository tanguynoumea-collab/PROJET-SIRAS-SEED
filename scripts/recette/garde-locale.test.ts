import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MESSAGE_GARDE_ABSENTE, VARIABLE_GARDE, cheminGarde, gardePresente } from './garde-locale';

describe('garde locale', () => {
  it('rend le chemin par défaut sans variable', () => {
    expect(cheminGarde('/r', {})).toBe(join('/r', 'donnees', 'garde', 'empreintes-listes.json'));
  });

  it('prend le chemin injecté par la variable', () => {
    expect(cheminGarde('/r', { [VARIABLE_GARDE]: 'x/y.json' })).toBe(resolve('/r', 'x/y.json'));
  });

  it('ignore une variable vide ou faite d’espaces', () => {
    const defaut = join('/r', 'donnees', 'garde', 'empreintes-listes.json');
    expect(cheminGarde('/r', { [VARIABLE_GARDE]: '' })).toBe(defaut);
    expect(cheminGarde('/r', { [VARIABLE_GARDE]: '   ' })).toBe(defaut);
  });

  it('détecte la présence et l’absence du fichier', () => {
    const dossier = mkdtempSync(join(tmpdir(), 'garde-'));
    const f = join(dossier, 'g.json');
    expect(gardePresente(f)).toBe(false);
    writeFileSync(f, '{}');
    expect(gardePresente(f)).toBe(true);
  });

  it('le message d’absence est explicite', () => {
    expect(MESSAGE_GARDE_ABSENTE).toContain('garde locale absente : contrôle sauté sur ce poste');
    expect(MESSAGE_GARDE_ABSENTE).toContain('generer-empreintes.ts');
  });
});
