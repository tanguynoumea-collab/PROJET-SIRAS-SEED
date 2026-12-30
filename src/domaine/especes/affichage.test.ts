import { describe, expect, it } from 'vitest';
import { ORDRE_ATTRIBUTS, libelleAttribut, texteAttribut, texteIllisible } from './affichage';
import { CLES_ATTRIBUTS } from './attributs';

/** Les séparateurs de milliers français (U+202F) se comparent comme des espaces. */
const lisible = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

const renseigne = <T>(valeur: T) => ({ etat: 'renseigne', valeur }) as const;

describe('D-15 : ordre et libellés des attributs', () => {
  it('commence par le seuil et la durée, et contient les sept attributs une fois', () => {
    expect(ORDRE_ATTRIBUTS).toEqual([
      'seuilMinimal',
      'dureeConservation',
      'famille',
      'port',
      'endemisme',
      'milieu',
      'typeGraine',
    ]);
    expect([...ORDRE_ATTRIBUTS].sort()).toEqual([...CLES_ATTRIBUTS].sort());
  });

  it('donne le libellé long de la base et le libellé court sans unité', () => {
    expect(libelleAttribut('seuilMinimal')).toBe('Seuil minimal (g)');
    expect(libelleAttribut('seuilMinimal', 'court')).toBe('Seuil minimal');
    expect(libelleAttribut('dureeConservation', 'court')).toBe('Durée de conservation');
    expect(libelleAttribut('typeGraine', 'court')).toBe('Type de graine');
  });
});

describe('D-15 : texte de chaque état d’un attribut', () => {
  it('écrit les nombres avec leur unité et les milliers séparés', () => {
    expect(lisible(texteAttribut('seuilMinimal', renseigne(1000)))).toBe('1 000 g');
    expect(texteAttribut('seuilMinimal', renseigne(12.345))).toBe('12,345 g');
    expect(texteAttribut('dureeConservation', renseigne(24))).toBe('24 mois');
    expect(texteAttribut('dureeConservation', renseigne(1))).toBe('1 mois');
  });

  it('écrit un texte tel quel, le vide et l’illisible en toutes lettres', () => {
    expect(texteAttribut('famille', renseigne('Exemplaceae'))).toBe('Exemplaceae');
    expect(texteAttribut('famille', { etat: 'non_renseigne' })).toBe('non renseigné');
    expect(
      texteAttribut('dureeConservation', { etat: 'illisible', texte: '24 mois environ' }),
    ).toBe('illisible : 24 mois environ');
  });

  it('nomme une formule sans résultat au lieu de laisser un blanc', () => {
    expect(texteAttribut('port', { etat: 'illisible', texte: '', formule: true })).toBe(
      'illisible : formule',
    );
  });
});

describe('D-22 : codes d’erreur Excel', () => {
  it.each(['#VALUE!', '#REF!', '#DIV/0!', '#N/A', '#NAME?', '#NULL!', '#NUM!'])(
    '%s se lit « erreur de calcul Excel »',
    (code) => {
      expect(texteIllisible(code)).toBe('erreur de calcul Excel');
      expect(texteAttribut('seuilMinimal', { etat: 'illisible', texte: code })).toBe(
        'illisible : erreur de calcul Excel',
      );
    },
  );

  it.each(['#1', 'abc', '#value!', ' #REF!'])('« %s » reste inchangé', (texte) => {
    expect(texteIllisible(texte)).toBe(texte);
  });
});
