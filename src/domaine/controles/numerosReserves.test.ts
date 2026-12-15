import { describe, expect, it } from 'vitest';
import { numerosReserves, type FichePourNumeros } from './numerosReserves';

function fiche(
  id: string,
  statut: string,
  numeroLot: string | undefined,
  journal: string | null,
): FichePourNumeros {
  return {
    id,
    statut,
    saisie: { textes: numeroLot === undefined ? {} : { numeroLot } },
    journal: journal === null ? null : { numeroRetenu: journal },
  };
}

// Ancien calcul du store (receptionStore.ts, avant 07.2 D-01), recopié pour l'iso-fonctionnalité.
function ancienCalcul(fiches: readonly FichePourNumeros[], id: string): string[] {
  return fiches
    .filter((f) => f.id !== id && (f.statut === 'a_valider' || f.statut === 'enregistrement'))
    .map((f) => (f.saisie.textes.numeroLot ?? '').trim())
    .filter((n) => n !== '');
}

describe('numerosReserves (07.2 D-01)', () => {
  it('ne compte jamais la fiche courante', () => {
    expect(numerosReserves([fiche('c', 'a_valider', '265002', '265001')], 'c')).toEqual([]);
  });

  it('ne compte jamais a_lire, enregistree ni rejetee, même avec un journal', () => {
    const fiches = [
      fiche('a', 'a_lire', '265002', '265001'),
      fiche('b', 'enregistree', '265003', '265004'),
      fiche('c', 'rejetee', undefined, '265005'),
    ];
    expect(numerosReserves(fiches, 'x')).toEqual([]);
  });

  it('le numéro saisi, nettoyé, et le numéro du journal sont réservés tous les deux', () => {
    expect(numerosReserves([fiche('a', 'a_valider', ' 265002 ', '265001')], 'x')).toEqual([
      '265002',
      '265001',
    ]);
  });

  it('un numéro saisi avec espaces, points ou tirets est réservé nettoyé, comme le contrôle (07.3 D-03)', () => {
    expect(numerosReserves([fiche('a', 'a_valider', '26 49 05', null)], 'x')).toEqual(['264905']);
    expect(numerosReserves([fiche('a', 'a_valider', '26.49-05', null)], 'x')).toEqual(['264905']);
  });

  it('journal N et numéro saisi M : N et M réservés (07.3 D-03)', () => {
    expect(numerosReserves([fiche('a', 'enregistrement', '265007', '265003')], 'x')).toEqual([
      '265007',
      '265003',
    ]);
  });

  it('numéro saisi égal au journal une fois nettoyé : réservé une seule fois (07.3 D-03)', () => {
    expect(numerosReserves([fiche('a', 'a_valider', '26 50 01', '265001')], 'x')).toEqual([
      '265001',
    ]);
  });

  it('sans numéro saisi, le journal réserve son numéro', () => {
    for (const saisi of [undefined, '', '  ']) {
      expect(numerosReserves([fiche('a', 'a_valider', saisi, '265001')], 'x')).toEqual(['265001']);
    }
  });

  it('une fiche en enregistrement sans numéro saisi réserve son journal', () => {
    expect(numerosReserves([fiche('a', 'enregistrement', undefined, '265003')], 'x')).toEqual([
      '265003',
    ]);
  });

  it('sans numéro saisi ni journal, rien', () => {
    expect(numerosReserves([fiche('a', 'a_valider', undefined, null)], 'x')).toEqual([]);
  });

  it('sans journal dans la file, égale l’ancien calcul', () => {
    const fiches = [
      fiche('a', 'a_valider', '265001', null),
      fiche('b', 'enregistrement', ' 265002', null),
      fiche('c', 'a_valider', undefined, null),
      fiche('d', 'enregistree', '265009', null),
      fiche('e', 'a_lire', '265010', null),
      fiche('x', 'a_valider', '265011', null),
    ];
    expect(numerosReserves(fiches, 'x')).toEqual(ancienCalcul(fiches, 'x'));
  });
});
