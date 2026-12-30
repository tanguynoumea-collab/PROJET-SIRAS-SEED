import { describe, expect, it } from 'vitest';
import {
  compterEspeces,
  ligneVersion,
  phraseEcart,
  phrasePerteEspeces,
  quand,
} from './formaterVersion';

describe('formaterVersion', () => {
  it('quand : format français et date invalide', () => {
    expect(quand('2026-12-04T10:32:00')).toBe('04/12/2026 à 10:32');
    expect(quand('pas une date')).toBe('date inconnue');
  });

  it('ligneVersion', () => {
    expect(
      ligneVersion({
        assetId: 'a',
        sha256: '0',
        octets: 1,
        seq: 3,
        enregistreLe: '2026-12-04T10:32:00',
        origine: 'ecriture',
      }),
    ).toBe('n° 3, enregistrée le 04/12/2026 à 10:32 (enregistrement)');
  });

  it('compterEspeces : zéro, singulier, pluriel', () => {
    expect(compterEspeces(0)).toBe('0 espèce renseignée');
    expect(compterEspeces(1)).toBe('1 espèce renseignée');
    expect(compterEspeces(14)).toBe('14 espèces renseignées');
  });

  it('phrasePerteEspeces : seulement quand des espèces seraient perdues', () => {
    expect(phrasePerteEspeces(14, 20)).toBe('Attention : 6 espèces renseignées seront perdues.');
    expect(phrasePerteEspeces(0, 1)).toBe('Attention : 1 espèce renseignée sera perdue.');
    expect(phrasePerteEspeces(20, 20)).toBeNull();
    expect(phrasePerteEspeces(21, 20)).toBeNull();
  });

  it('phraseEcart : retrait, ajout, mixte, égalité', () => {
    expect(phraseEcart({ lots: 10, mouvements: 2 }, { lots: 12, mouvements: 2 })).toBe(
      'Revenir à cette version retirera 2 lots.',
    );
    expect(phraseEcart({ lots: 12, mouvements: 3 }, { lots: 10, mouvements: 1 })).toBe(
      'Revenir à cette version ajoutera 2 lots et 2 mouvements.',
    );
    expect(phraseEcart({ lots: 9, mouvements: 2 }, { lots: 10, mouvements: 1 })).toBe(
      'Revenir à cette version retirera 1 lot et ajoutera 1 mouvement.',
    );
    expect(phraseEcart({ lots: 5, mouvements: 1 }, { lots: 5, mouvements: 1 })).toBe(
      'Cette version a le même nombre de lots et de mouvements que votre base actuelle.',
    );
  });
});
