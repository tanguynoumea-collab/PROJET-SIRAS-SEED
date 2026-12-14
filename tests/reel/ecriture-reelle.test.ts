import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { ajouterLigne } from '../../src/domaine/v1/xlsx/ajouterLigne';
import { annulerPatchs, ecrireLigne } from '../../src/domaine/v1/xlsx/ecriture';
import { comparerParties } from '../../src/domaine/xlsx/integrite';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';
import { lireSchemas } from '../../src/domaine/xlsx/schema';
import { lireTexte, ouvrirClasseur, type ZipClasseur } from '../../src/domaine/xlsx/zip';
import { CHEMIN_VRAI_CLASSEUR, vraiClasseurPresent } from '../fixtures/chemins';

const PARTIES_IDENTIQUES = [
  'xl/calcChain.xml',
  'xl/sharedStrings.xml',
  'xl/tables/table1.xml',
  'xl/workbook.xml',
];

// Tout se passe en mémoire : le vrai classeur de l'utilisatrice n'est jamais écrit.
describe.skipIf(!vraiClasseurPresent())('écriture sur le vrai classeur', () => {
  let bytes: Uint8Array;
  let zipOriginal: ZipClasseur;

  beforeAll(async () => {
    bytes = new Uint8Array(readFileSync(CHEMIN_VRAI_CLASSEUR));
    zipOriginal = await ouvrirClasseur(bytes);
  });

  it('écrit TabStock en ligne 2803 et TabSorties en ligne 183, une seule feuille change', async () => {
    const debut = performance.now();
    const stock = await ajouterLigne(bytes, 'TabStock', {
      'Numéro de lot': { type: 'texte', valeur: '269999' },
      'Masse triée (g)': { type: 'nombre', valeur: 1000 },
      Remarques: { type: 'texte', valeur: 'ESSAI AUTOMATIQUE' },
    });
    const duree = Math.round(performance.now() - debut);
    console.log(`Durée d'une écriture complète sur le vrai classeur : ${duree} ms`);
    expect(stock.ligne).toBe(2803);
    const diffStock = comparerParties(zipOriginal, await ouvrirClasseur(stock.bytes));
    expect(diffStock).toEqual({
      modifiees: ['xl/worksheets/sheet4.xml'],
      ajoutees: [],
      manquantes: [],
    });
    const zipStock = await ouvrirClasseur(stock.bytes);
    for (const chemin of PARTIES_IDENTIQUES) {
      expect(zipStock.parties.get(chemin)).toEqual(zipOriginal.parties.get(chemin));
    }

    const sorties = await ajouterLigne(bytes, 'TabSorties', {
      'Numéro de lot': { type: 'texte', valeur: '269999' },
      'Poids fourni (g)': { type: 'nombre', valeur: 5 },
      Remarques: { type: 'texte', valeur: 'ESSAI AUTOMATIQUE' },
    });
    expect(sorties.ligne).toBe(183);
    const diffSorties = comparerParties(zipOriginal, await ouvrirClasseur(sorties.bytes));
    expect(diffSorties.modifiees).toEqual(['xl/worksheets/sheet5.xml']);
  }, 120_000);

  it('50 écritures successives dans TabStock : lignes 2803 à 2852, relues et vérifiées', async () => {
    let courant = bytes;
    for (let i = 0; i < 50; i++) {
      const r = await ajouterLigne(courant, 'TabStock', {
        'Numéro de lot': { type: 'texte', valeur: `2699${String(i).padStart(2, '0')}` },
        'Masse triée (g)': { type: 'nombre', valeur: 100 + i },
        Remarques: { type: 'texte', valeur: 'ESSAI AUTOMATIQUE' },
      });
      expect(r.ligne).toBe(2803 + i);
      courant = r.bytes;
    }
    const relu = await lireClasseur(courant);
    expect(relu.lots).toHaveLength(2801 + 50);
    expect(relu.premiereLigneLibre.stock).toBe(2853);
    const diff = comparerParties(zipOriginal, await ouvrirClasseur(courant));
    expect(diff).toEqual({
      modifiees: ['xl/worksheets/sheet4.xml'],
      ajoutees: [],
      manquantes: [],
    });
  }, 600_000);

  it('le patch inverse redonne exactement sheet4.xml d’origine', () => {
    const schema = lireSchemas(zipOriginal).stock;
    const xml = lireTexte(zipOriginal, schema.cheminFeuille);
    const r = ecrireLigne(xml, schema, {
      'Numéro de lot': { type: 'texte', valeur: '269999' },
      'Masse triée (g)': { type: 'nombre', valeur: 1000 },
    });
    expect(r.xml).not.toBe(xml);
    expect(annulerPatchs(r.xml, r.patchs) === xml).toBe(true);
  });
});
