import { describe, expect, it } from 'vitest';
import {
  cleIdentifiant,
  construireIdentifiant,
  indexerParIdentifiant,
  verifierIdentifiant,
} from './identifiant';
import { CLOTURES, PORTE_SUR, STATUTS_CALCULES, TYPES_MOUVEMENT } from './valeursV2';

describe('cleIdentifiant', () => {
  it('ignore la casse, sans rogner', () => {
    expect(cleIdentifiant('TST-260101')).toBe(cleIdentifiant('tst-260101'));
    expect(cleIdentifiant('Éa-1')).toBe(cleIdentifiant('éA-1'));
    expect(cleIdentifiant('abc ')).not.toBe(cleIdentifiant('abc'));
  });
});

describe('verifierIdentifiant', () => {
  it('accepte un identifiant valide', () => {
    expect(verifierIdentifiant('TST-260101')).toEqual({ valide: true });
  });
  it('refuse selon la raison', () => {
    const raison = (id: string) => {
      const r = verifierIdentifiant(id);
      return r.valide ? null : r.raison;
    };
    expect(raison('')).toBe('vide');
    expect(raison(' TST-1')).toBe('espaces_de_bord');
    expect(raison('TST-1 ')).toBe('espaces_de_bord');
    for (const c of '*?~<>=') expect(raison(`TST${c}1`)).toBe('caractere_interdit');
    expect(raison('260101')).toBe('sans_lettre');
    expect(raison('260-101')).toBe('sans_lettre');
    expect(raison('A'.repeat(65))).toBe('trop_long');
  });
});

describe('construireIdentifiant', () => {
  it('assemble code et numéro', () => {
    expect(construireIdentifiant('ABC', '260101')).toEqual({
      identifiant: 'ABC-260101',
      corrections: [],
    });
  });
  it('remplace un code absent', () => {
    const attendu = { identifiant: 'INCONNU-260101', corrections: ['code_absent'] };
    expect(construireIdentifiant(null, '260101')).toEqual(attendu);
    expect(construireIdentifiant('  ', '260101')).toEqual(attendu);
  });
  it('remplace les espaces', () => {
    expect(construireIdentifiant('ABC', ' 260101 bis ')).toEqual({
      identifiant: 'ABC-260101-bis',
      corrections: ['espaces'],
    });
  });
  it('remplace les caractères interdits', () => {
    expect(construireIdentifiant('ABC', '26*01?01')).toEqual({
      identifiant: 'ABC-26_01_01',
      corrections: ['caractere_interdit'],
    });
  });
});

describe('indexerParIdentifiant', () => {
  it('regroupe sans casse et ignore les identifiants nuls', () => {
    const a = { identifiant: 'A-1' as string | null, n: 1 };
    const b = { identifiant: 'a-1' as string | null, n: 2 };
    const c = { identifiant: null as string | null, n: 3 };
    const index = indexerParIdentifiant([a, b, c]);
    expect([...index.keys()]).toEqual(['a-1']);
    expect(index.get('a-1')).toEqual([a, b]);
  });
});

describe('valeursV2', () => {
  it('garde les valeurs et l ordre attendus', () => {
    expect([...CLOTURES]).toEqual(['Éliminé', 'Fusionné', 'Introuvable', 'Épuisé (historique)']);
    expect([...STATUTS_CALCULES]).toEqual(['À trier', 'Disponible', 'Épuisé', 'Masse inconnue']);
    expect([...PORTE_SUR]).toEqual(['trié', 'brut']);
    expect(TYPES_MOUVEMENT).toHaveLength(7);
    expect(TYPES_MOUVEMENT[6]).toBe('fusion entrée');
  });
});
