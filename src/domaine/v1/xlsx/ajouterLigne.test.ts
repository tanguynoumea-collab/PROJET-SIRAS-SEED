import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../../../tests/fixtures/chemins';
import type { ValeurCellule } from '../../modele/types';
import { ajouterLigne } from './ajouterLigne';
import { ErreurEcriture } from './ecriture';
import { comparerParties } from '../../xlsx/integrite';
import { lireClasseur } from './lecture';
import { ouvrirClasseur } from '../../xlsx/zip';

const mini = (): Uint8Array => new Uint8Array(readFileSync(CHEMIN_MINI));

const valeursStock: Record<string, ValeurCellule> = {
  'Numéro de lot': { type: 'texte', valeur: '265304' },
  Espèce: { type: 'texte', valeur: 'Acacia spirorbis' },
  'Date de réception': { type: 'date', serie: 46360 },
  'Masse brute (g)': { type: 'nombre', valeur: 1250 },
  'Masse triée (g)': { type: 'nombre', valeur: 177.11 },
  Remarques: { type: 'texte', valeur: 'ESSAI AUTOMATIQUE <a> & "b"' },
};

async function codeErreur(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ErreurEcriture) return e.code;
    throw e;
  }
  return 'aucune';
}

describe('ajouterLigne sur le mini-classeur', () => {
  it('ne modifie que la feuille Stock et la relecture donne les mêmes valeurs', async () => {
    const avant = mini();
    const classeur = await lireClasseur(avant);
    const espece = classeur.listes.especes[0]?.nomLatin ?? '';
    const valeurs = { ...valeursStock, Espèce: { type: 'texte', valeur: espece } } as const;
    const r = await ajouterLigne(avant, 'TabStock', valeurs);
    expect(r.ligne).toBe(12);
    expect(r.cheminFeuille).toBe('xl/worksheets/sheet2.xml');
    const diff = comparerParties(await ouvrirClasseur(avant), await ouvrirClasseur(r.bytes));
    expect(diff).toEqual({ modifiees: ['xl/worksheets/sheet2.xml'], ajoutees: [], manquantes: [] });

    const relu = await lireClasseur(r.bytes);
    const lot = relu.lots.find((l) => l.ligne === 12);
    expect(lot).toMatchObject({
      numeroLot: '265304',
      espece,
      dateReception: 46360,
      masseBruteG: 1250,
      masseTrieeG: 177.11,
      remarques: 'ESSAI AUTOMATIQUE <a> & "b"',
    });
    expect(relu.lots).toHaveLength(classeur.lots.length + 1);
  });

  it('est relu indépendamment par SheetJS : le numéro de lot reste du texte', async () => {
    const r = await ajouterLigne(mini(), 'TabStock', {
      'Numéro de lot': { type: 'texte', valeur: '265304' },
    });
    const XLSX = await import('xlsx');
    const wb = XLSX.read(r.bytes, { type: 'array', cellDates: false });
    const feuille = wb.Sheets['Stock'];
    expect(feuille?.['B12']).toMatchObject({ t: 's', v: '265304' });
  });

  it('écrit dans TabSorties : seule sheet3.xml change, ligne 6', async () => {
    const avant = mini();
    const r = await ajouterLigne(avant, 'TabSorties', {
      'Numéro de lot': { type: 'texte', valeur: '265304' },
      'Date de sortie': { type: 'date', serie: 46361 },
      'Poids fourni (g)': { type: 'nombre', valeur: 12.5 },
    });
    expect(r.ligne).toBe(6);
    const diff = comparerParties(await ouvrirClasseur(avant), await ouvrirClasseur(r.bytes));
    expect(diff.modifiees).toEqual(['xl/worksheets/sheet3.xml']);
    const relu = await lireClasseur(r.bytes);
    expect(relu.sorties.find((s) => s.ligne === 6)).toMatchObject({
      numeroLot: '265304',
      poidsFourniG: 12.5,
    });
  });

  it('remplit les lignes 12 à 40 en 29 écritures puis refuse la 30e', async () => {
    const original = mini();
    const zipOriginal = await ouvrirClasseur(original);
    let bytes = original;
    for (let i = 0; i < 29; i++) {
      const r = await ajouterLigne(bytes, 'TabStock', {
        'Numéro de lot': { type: 'texte', valeur: `2653${String(i).padStart(2, '0')}` },
        'Masse triée (g)': { type: 'nombre', valeur: 100 + i },
      });
      expect(r.ligne).toBe(12 + i);
      bytes = r.bytes;
      const diff = comparerParties(zipOriginal, await ouvrirClasseur(bytes));
      expect(diff.modifiees).toEqual(['xl/worksheets/sheet2.xml']);
      expect(diff.ajoutees).toEqual([]);
      expect(diff.manquantes).toEqual([]);
    }
    expect(
      await codeErreur(
        ajouterLigne(bytes, 'TabStock', { 'Numéro de lot': { type: 'texte', valeur: 'X' } }),
      ),
    ).toBe('lignes_epuisees');
  });

  it('refuse une feuille corrompue après écriture : rien n’est rendu', async () => {
    const code = await codeErreur(
      ajouterLigne(
        mini(),
        'TabStock',
        { 'Numéro de lot': { type: 'texte', valeur: '265304' } },
        {
          apresEcriture: (xml) =>
            xml.replace(
              '<c r="B12" s="5" t="inlineStr"><is><t>265304</t></is></c>',
              '<c r="B12" s="5"/>',
            ),
        },
      ),
    );
    expect(['integrite', 'relecture']).toContain(code);
    const code2 = await codeErreur(
      ajouterLigne(
        mini(),
        'TabStock',
        { 'Numéro de lot': { type: 'texte', valeur: '265304' } },
        { apresEcriture: (xml) => xml.replace('<t>265304</t>', '<t>265305</t>') },
      ),
    );
    expect(['integrite', 'relecture']).toContain(code2);
  });
});
