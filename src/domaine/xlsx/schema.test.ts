import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../../tests/fixtures/chemins';
import { decoderNomOoxml, lireSchemas } from './schema';
import { ouvrirClasseur } from './zip';

describe('schémas des tableaux', () => {
  it('décode les noms OOXML', () => {
    expect(decoderNomOoxml('Masse triée restante_x000a_ (g)')).toBe('Masse triée restante\n (g)');
    expect(decoderNomOoxml('Client')).toBe('Client');
  });

  it('résout Stock et Sorties par les relations, pas par le numéro de feuille', async () => {
    const zip = await ouvrirClasseur(new Uint8Array(readFileSync(CHEMIN_MINI)));
    const { stock, sorties } = lireSchemas(zip);
    expect(stock).toMatchObject({
      nom: 'TabStock',
      feuille: 'Stock',
      cheminFeuille: 'xl/worksheets/sheet2.xml',
      ref: 'A1:R40',
      premiereLigne: 2,
      derniereLigne: 40,
    });
    expect(stock.colonnes).toHaveLength(18);
    expect(stock.colonnes.filter((c) => c.formule).map((c) => c.lettre)).toEqual([
      'A',
      'C',
      'K',
      'Q',
      'R',
    ]);
    expect(stock.colonnes[10]).toMatchObject({ nom: 'Masse triée restante\n (g)', lettre: 'K' });
    expect(sorties).toMatchObject({
      nom: 'TabSorties',
      cheminFeuille: 'xl/worksheets/sheet3.xml',
      ref: 'A1:G40',
    });
    expect(sorties.colonnes.filter((c) => c.formule).map((c) => c.lettre)).toEqual(['F']);
  });
});
