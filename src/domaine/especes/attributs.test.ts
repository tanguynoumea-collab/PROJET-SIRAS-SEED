import { describe, expect, it } from 'vitest';
import { tableV2 } from '../modele/colonnesV2';
import type { CelluleEnErreur, LigneLue, ValeurLue } from '../xlsx/tables';
import {
  CLES_ATTRIBUTS,
  compterEspecesRenseignees,
  compterFichesDefaites,
  ENTETES_ATTRIBUTS,
  LECTURE_ESPECES,
  estRenseignee,
  projeterAttributs,
  type CleAttribut,
} from './attributs';

const entete = (cle: string): string =>
  tableV2('TabEspeces').colonnes.find((c) => c.cle === cle)!.entete;

/** Ligne de TabEspeces fictive : toutes les colonnes présentes et vides, sauf celles données. */
function ligne(
  numero: number,
  valeurs: Partial<Record<CleAttribut | 'code' | 'espece', ValeurLue>> = {},
): LigneLue {
  const base: Record<string, ValeurLue> = {};
  for (const c of tableV2('TabEspeces').colonnes) base[c.entete] = null;
  base[entete('code')] = 'EXM';
  base[entete('espece')] = 'Exemplum montanum';
  for (const [cle, v] of Object.entries(valeurs)) base[entete(cle)] = v;
  return { ligne: numero, valeurs: base };
}

const lire = (cle: CleAttribut, v: ValeurLue) =>
  projeterAttributs([ligne(2, { [cle]: v })])[0]![cle];

describe('projeterAttributs', () => {
  it('rend les sept attributs non renseignés quand les cellules sont vides', () => {
    const [a] = projeterAttributs([ligne(2)]);
    expect(a).toMatchObject({ ligne: 2, code: 'EXM', espece: 'Exemplum montanum' });
    expect(CLES_ATTRIBUTS).toHaveLength(7);
    for (const cle of CLES_ATTRIBUTS) expect(a![cle]).toEqual({ etat: 'non_renseigne' });
  });

  it('lit un attribut texte, et dit illisible un nombre ou un booléen', () => {
    expect(lire('famille', 'Exemplaceae')).toEqual({ etat: 'renseigne', valeur: 'Exemplaceae' });
    expect(lire('famille', 12)).toEqual({ etat: 'illisible', texte: '12' });
    expect(lire('famille', true)).toEqual({ etat: 'illisible', texte: 'VRAI' });
    expect(lire('milieu', false)).toEqual({ etat: 'illisible', texte: 'FAUX' });
  });

  it('n’accepte pour la durée qu’un entier strictement positif', () => {
    expect(lire('dureeConservation', 24)).toEqual({ etat: 'renseigne', valeur: 24 });
    const refus: [ValeurLue, string][] = [
      [0, '0'],
      [-3, '-3'],
      [24.5, '24,5'],
      ['24 mois', '24 mois'],
      ['24', '24'],
    ];
    for (const [v, texte] of refus) {
      expect(lire('dureeConservation', v)).toEqual({ etat: 'illisible', texte });
    }
  });

  it('n’accepte pour le seuil qu’un nombre strictement positif', () => {
    expect(lire('seuilMinimal', 0.5)).toEqual({ etat: 'renseigne', valeur: 0.5 });
    const refus: [ValeurLue, string][] = [
      [0, '0'],
      [-1, '-1'],
      ['abc', 'abc'],
    ];
    for (const [v, texte] of refus) {
      expect(lire('seuilMinimal', v)).toEqual({ etat: 'illisible', texte });
    }
  });

  it('fait passer une cellule en erreur Excel avant sa valeur vide', () => {
    const erreur = (table: string, numero: number): CelluleEnErreur => ({
      table,
      ligne: numero,
      entete: entete('seuilMinimal'),
      code: '#VALUE!',
    });
    const [a, b] = projeterAttributs(
      [ligne(2), ligne(3)],
      [erreur('TabEspeces', 2), erreur('TabStock', 3)],
    );
    expect(a!.seuilMinimal).toEqual({ etat: 'illisible', texte: '#VALUE!' });
    expect(b!.seuilMinimal).toEqual({ etat: 'non_renseigne' });
  });

  it('dit non renseigné un attribut dont la colonne est absente', () => {
    const l = ligne(2);
    delete l.valeurs[entete('port')];
    expect(projeterAttributs([l])[0]!.port).toEqual({ etat: 'non_renseigne' });
  });

  it('ignore une ligne sans nom d’espèce et garde un code absent', () => {
    const sortie = projeterAttributs([
      ligne(2, { espece: null, famille: 'Exemplaceae' }),
      ligne(3, { espece: 'Silva specimen', code: null }),
    ]);
    expect(sortie).toHaveLength(1);
    expect(sortie[0]).toMatchObject({ ligne: 3, code: null, espece: 'Silva specimen' });
  });
});

describe('cellules à formule (D-08)', () => {
  const formule = (cle: CleAttribut) => ({ table: 'TabEspeces', ligne: 2, entete: entete(cle) });

  it('désigne les sept colonnes d’attribut, sans Code ni Espèce', () => {
    expect(ENTETES_ATTRIBUTS).toEqual(CLES_ATTRIBUTS.map(entete));
    expect(LECTURE_ESPECES).toEqual({ TabEspeces: ENTETES_ATTRIBUTS });
  });

  it('dit illisible et marqué formule, avec la valeur lue ou un texte vide', () => {
    const [a] = projeterAttributs(
      [ligne(2, { seuilMinimal: 12.5, famille: 'Exemplaceae' })],
      [],
      [formule('seuilMinimal'), formule('famille'), formule('port')],
    );
    expect(a!.seuilMinimal).toEqual({ etat: 'illisible', texte: '12,5', formule: true });
    expect(a!.famille).toEqual({ etat: 'illisible', texte: 'Exemplaceae', formule: true });
    expect(a!.port).toEqual({ etat: 'illisible', texte: '', formule: true });
    expect(a!.milieu).toEqual({ etat: 'non_renseigne' });
  });

  it('fait passer la formule avant l’erreur, dont elle garde le code', () => {
    const [a] = projeterAttributs(
      [ligne(2)],
      [{ ...formule('seuilMinimal'), code: '#REF!' }],
      [formule('seuilMinimal')],
    );
    expect(a!.seuilMinimal).toEqual({ etat: 'illisible', texte: '#REF!', formule: true });
  });

  it('ne pose pas de clé formule sans formule', () => {
    const [a] = projeterAttributs([ligne(2, { seuilMinimal: -1 })]);
    expect(a!.seuilMinimal).toStrictEqual({ etat: 'illisible', texte: '-1' });
  });
});

describe('espèces renseignées', () => {
  it('compte une espèce dès un attribut renseigné, jamais pour un illisible', () => {
    const liste = projeterAttributs([
      ligne(2),
      ligne(3, { seuilMinimal: -1, dureeConservation: 'abc' }),
      ligne(4, { typeGraine: 'orthodoxe' }),
    ]);
    expect(liste.map(estRenseignee)).toEqual([false, false, true]);
    expect(compterEspecesRenseignees(liste)).toBe(1);
  });

  it('compterFichesDefaites : valeur corrigée, ajoutée ou vidée depuis, jamais une fiche identique', () => {
    const lire = (seuil: number | null, port: string | null = null) =>
      projeterAttributs([ligne(2, { famille: 'Fictaceae', seuilMinimal: seuil, port }), ligne(3)]);
    const actuelle = lire(100);
    expect(compterFichesDefaites(lire(100), actuelle)).toBe(0);
    // Même nombre d'espèces renseignées dans les trois cas suivants.
    expect(compterFichesDefaites(lire(4000), actuelle)).toBe(1);
    expect(compterFichesDefaites(lire(null), actuelle)).toBe(1);
    expect(compterFichesDefaites(lire(100, 'arbre'), actuelle)).toBe(1);
    // Une fiche remplie dans la version et vide aujourd'hui revient aussi à son ancien contenu.
    expect(compterFichesDefaites(actuelle, projeterAttributs([ligne(2), ligne(3)]))).toBe(1);
    // Espèce absente de la version : ses valeurs seraient perdues, une fiche vide ne perd rien.
    expect(compterFichesDefaites([], actuelle)).toBe(1);
  });
});
