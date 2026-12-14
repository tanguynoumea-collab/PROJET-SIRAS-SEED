import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';
import { CHEMIN_VRAI_CLASSEUR, vraiClasseurPresent } from '../fixtures/chemins';

// Lecture seule : le vrai classeur de l'utilisatrice n'est jamais modifié ni commité.
describe.skipIf(!vraiClasseurPresent())('lecture du vrai classeur', () => {
  it('lit 2801 lots, 181 sorties et les listes par nom d’en-tête', async () => {
    const c = await lireClasseur(new Uint8Array(readFileSync(CHEMIN_VRAI_CLASSEUR)));
    console.log(
      `Lots : ${c.lots.length}, sorties : ${c.sorties.length}, espèces : ${c.listes.especes.length}`,
    );
    expect(c.lots).toHaveLength(2801);
    expect(c.sorties).toHaveLength(181);
    expect(c.premiereLigneLibre).toEqual({ stock: 2803, sorties: 183 });
    expect(c.schemas.stock.cheminFeuille).toBe('xl/worksheets/sheet4.xml');
    expect(c.schemas.sorties.cheminFeuille).toBe('xl/worksheets/sheet5.xml');
    // La borne dépend du classeur lu : source d'origine (2994) ou base préparée (3994).
    expect(c.schemas.stock.ref).toBe(`A1:R${c.schemas.stock.derniereLigne}`);
    expect([2994, 3994]).toContain(c.schemas.stock.derniereLigne);
    expect(c.schemas.sorties.ref).toBe('A1:G3025');
    expect(c.listes.especes.length).toBeGreaterThanOrEqual(500);
    expect(c.schemas.stock.colonnes.filter((x) => x.formule).map((x) => x.lettre)).toEqual([
      'A',
      'C',
      'K',
      'Q',
      'R',
    ]);
    expect(c.lots.every((l) => typeof l.numeroLot === 'string' && l.numeroLot.length > 0)).toBe(
      true,
    );
  });
});
