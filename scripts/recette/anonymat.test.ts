import { describe, expect, it } from 'vitest';
import type { Classeur } from '../../src/domaine/modele/types';
import { chercherValeursSensibles, valeursSensibles } from './anonymat';

describe('valeursSensibles (valeurs fictives)', () => {
  it('rassemble listes, lots et sorties, et ignore les null', () => {
    const c = {
      listes: {
        especes: [{ nomLatin: 'E1', code: 'X' }],
        sites: ['S1'],
        clients: ['C1'],
        collecteurs: ['K1'],
        lieuxStockage: ['L1'],
        destinations: ['D1'],
      },
      lots: [{ espece: 'E2', lieuCollecte: null, client: 'C2', collecteur: 'K2' }],
      sorties: [{ destination: 'D2' }, { destination: null }],
    } as unknown as Classeur;
    expect(valeursSensibles(c).sort()).toEqual(
      ['E1', 'S1', 'C1', 'K1', 'L1', 'D1', 'E2', 'C2', 'K2', 'D2'].sort(),
    );
  });
});

describe('chercherValeursSensibles (valeurs fictives)', () => {
  const valeurs = ['Planta fictiva', 'Baie Exemple', 'Zed', 'Client Fictif'];

  it('ne trouve rien dans un rapport générique', () => {
    const texte = 'espèce A lue sur le site B pour le client C.\nseq +1';
    expect(chercherValeursSensibles(texte, valeurs)).toEqual({ nombre: 0, lignes: [] });
  });

  it('compte les valeurs distinctes et donne les lignes, sans accent ni casse', () => {
    const texte = 'ligne 1 : PLANTA FICTIVA\nrien\nligne 3 : baie  exemple et planta fictiva';
    expect(chercherValeursSensibles(texte, valeurs)).toEqual({ nombre: 2, lignes: [1, 3] });
  });

  it('ignore les valeurs de moins de 4 caractères', () => {
    expect(chercherValeursSensibles('Zed Zed', valeurs).nombre).toBe(0);
  });
});
