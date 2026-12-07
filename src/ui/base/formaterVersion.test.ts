import { describe, expect, it } from 'vitest';
import { ligneVersion, phraseEcart, quand } from './formaterVersion';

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

  it('phraseEcart : retrait, ajout, mixte, égalité', () => {
    expect(phraseEcart({ lots: 10, sorties: 2 }, { lots: 12, sorties: 2 })).toBe(
      'Revenir à cette version retirera 2 lots.',
    );
    expect(phraseEcart({ lots: 12, sorties: 3 }, { lots: 10, sorties: 1 })).toBe(
      'Revenir à cette version ajoutera 2 lots et 2 sorties.',
    );
    expect(phraseEcart({ lots: 9, sorties: 2 }, { lots: 10, sorties: 1 })).toBe(
      'Revenir à cette version retirera 1 lot et ajoutera 1 sortie.',
    );
    expect(phraseEcart({ lots: 5, sorties: 1 }, { lots: 5, sorties: 1 })).toBe(
      'Cette version a le même nombre de lots et de sorties que votre base actuelle.',
    );
  });
});
