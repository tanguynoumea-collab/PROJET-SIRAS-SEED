import { describe, expect, it } from 'vitest';
import {
  chercherEmpreintes,
  formeDeValeur,
  schemaFichierEmpreintes,
  sha256,
  type FichierEmpreintes,
} from './empreintes';

function fichier(valeurs: string[], exceptions: FichierEmpreintes['exceptions'] = []) {
  return {
    version: 1 as const,
    longueurMin: 6 as const,
    empreintes: valeurs.map((v) => sha256(formeDeValeur(v) ?? '')),
    exceptions,
  };
}

describe('formeDeValeur (valeurs fictives)', () => {
  it('normalise accents, casse et espaces', () => {
    expect(formeDeValeur('Planta  Fictíva')).toBe('planta fictiva');
  });
  it('rend null sous 6 caractères', () => {
    expect(formeDeValeur('Zed')).toBeNull();
  });
  it('ne garde que les 4 premiers mots', () => {
    expect(formeDeValeur('un deux trois quatre cinq six')).toBe('un deux trois quatre');
  });
});

describe('chercherEmpreintes', () => {
  it('trouve des valeurs de 1 à 4 mots avec ligne, sans casse ni accent', () => {
    const f = fichier(['Planta', 'Site Exemple', 'Client Fictif Un', 'Alpha Beta Gamma Delta']);
    const texte = [
      'rien',
      'le PLANTA ici',
      'site-exemple',
      'Client, Fictif Un',
      'alpha beta gamma delta',
    ].join('\n');
    const r = chercherEmpreintes([{ chemin: 'a.md', texte }], f);
    expect(r).toEqual([
      { chemin: 'a.md', ligne: 2 },
      { chemin: 'a.md', ligne: 3 },
      { chemin: 'a.md', ligne: 4 },
      { chemin: 'a.md', ligne: 5 },
    ]);
  });
  it('ne cherche jamais une forme de moins de 6 caractères et ignore les pluriels', () => {
    const f = { ...fichier(['exemple']), empreintes: [sha256('exemple'), sha256('zed')] };
    expect(chercherEmpreintes([{ chemin: 'a', texte: 'zed\nexemples' }], f)).toEqual([]);
    expect(chercherEmpreintes([{ chemin: 'a', texte: 'exemple' }], f)).toHaveLength(1);
  });
  it('applique les exceptions globales et par chemin', () => {
    const e = sha256('planta');
    const globale = fichier(['Planta'], [{ empreinte: e, raison: 'test' }]);
    expect(chercherEmpreintes([{ chemin: 'a.ts', texte: 'planta' }], globale)).toEqual([]);
    const locale = fichier(['Planta'], [{ empreinte: e, raison: 'test', chemins: ['a.ts'] }]);
    expect(chercherEmpreintes([{ chemin: 'a.ts', texte: 'planta' }], locale)).toEqual([]);
    expect(chercherEmpreintes([{ chemin: 'b.ts', texte: 'planta' }], locale)).toHaveLength(1);
  });
});

describe('schemaFichierEmpreintes', () => {
  it('refuse une empreinte invalide et les clés inconnues', () => {
    const ok = { version: 1, longueurMin: 6, empreintes: [sha256('planta')], exceptions: [] };
    expect(schemaFichierEmpreintes.safeParse(ok).success).toBe(true);
    expect(schemaFichierEmpreintes.safeParse({ ...ok, empreintes: ['ABC'] }).success).toBe(false);
    expect(schemaFichierEmpreintes.safeParse({ ...ok, extra: 1 }).success).toBe(false);
  });
});
