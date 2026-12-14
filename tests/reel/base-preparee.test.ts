import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { COLONNES_SAISIE_STOCK } from '../../src/domaine/v1/modele/colonnes';
import type { Classeur } from '../../src/domaine/modele/types';
import { ajouterLigne } from '../../src/domaine/v1/xlsx/ajouterLigne';
import { comparerParties } from '../../src/domaine/xlsx/integrite';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';
import { lireTexte, ouvrirClasseur, type ZipClasseur } from '../../src/domaine/xlsx/zip';

// Preuves BASE-01 : la base préparée par COM garde tout l'historique, a plus de 1 000 lignes
// libres préformatées, et repasse la lecture et l'écriture du noyau. Tout se passe en mémoire.
const BASE = process.env['SIRAS_BASE'] ?? 'donnees/prepare/Stock_graines_base_v1.xlsx';
const SOURCE = 'donnees/source/Stock_graines_15 oct 2026.xlsx';
const BORNE_STOCK = 3994;

describe.skipIf(!existsSync(BASE) || !existsSync(SOURCE))('base préparée (BASE-01)', () => {
  let bytesBase: Uint8Array;
  let zipBase: ZipClasseur;
  let base: Classeur;
  let source: Classeur;

  beforeAll(async () => {
    bytesBase = new Uint8Array(readFileSync(BASE));
    zipBase = await ouvrirClasseur(bytesBase);
    base = await lireClasseur(bytesBase);
    source = await lireClasseur(new Uint8Array(readFileSync(SOURCE)));
  }, 120_000);

  it("l'historique est identique à la lecture : lots, sorties, listes", () => {
    expect(base.lots).toHaveLength(2801);
    expect(base.sorties).toHaveLength(181);
    expect(base.lots).toEqual(source.lots);
    expect(base.sorties).toEqual(source.sorties);
    expect(base.listes).toEqual(source.listes);
  });

  it('TabStock a plus de 1 000 lignes libres, TabSorties est inchangée', () => {
    const { stock, sorties } = base.schemas;
    expect(stock.ref).toBe(`A1:R${BORNE_STOCK}`);
    expect(stock.derniereLigne).toBe(BORNE_STOCK);
    expect(base.premiereLigneLibre.stock).toBe(2803);
    expect(stock.derniereLigne - 2802).toBeGreaterThanOrEqual(1000);
    expect(sorties.ref).toBe('A1:G3025');
    expect(base.premiereLigneLibre.sorties).toBe(183);
  });

  it('les colonnes à formule sont détectées (sinon l’écriture refuserait, D-07)', () => {
    const lettres = (t: 'stock' | 'sorties'): string[] =>
      base.schemas[t].colonnes.filter((c) => c.formule).map((c) => c.lettre);
    expect(lettres('stock')).toEqual(['A', 'C', 'K', 'Q', 'R']);
    expect(lettres('sorties')).toEqual(['F']);
  });

  it('fullCalcOnLoad="1" est posé une seule fois', () => {
    const xml = lireTexte(zipBase, 'xl/workbook.xml');
    expect(xml.match(/fullCalcOnLoad="1"/g)).toHaveLength(1);
  });

  it('plus aucune plage fixe sur 2994, 622 ou 615 dans les feuilles et les tableaux', () => {
    const concernees = [...zipBase.parties.keys()].filter(
      (c) =>
        /^xl\/worksheets\/sheet[0-9]+\.xml$/.test(c) || /^xl\/tables\/table[0-9]+\.xml$/.test(c),
    );
    expect(concernees.length).toBeGreaterThanOrEqual(7);
    for (const chemin of concernees) {
      const xml = lireTexte(zipBase, chemin);
      expect(xml.includes('$2994'), `${chemin} contient $2994`).toBe(false);
      expect(xml.includes('$622'), `${chemin} contient $622`).toBe(false);
      expect(xml.includes('$615'), `${chemin} contient $615`).toBe(false);
    }
  });

  it('la dernière ligne préformatée est vide en saisie et porte ses formules', () => {
    const xml = lireTexte(zipBase, base.schemas.stock.cheminFeuille);
    const debut = xml.indexOf(`<row r="${BORNE_STOCK}"`);
    expect(debut).toBeGreaterThan(0);
    const fin = xml.indexOf('</row>', debut);
    const ligne = xml.slice(debut, fin);
    for (const col of COLONNES_SAISIE_STOCK) {
      const re = new RegExp(`<c r="${col}${BORNE_STOCK}" s="[0-9]+"/>`);
      expect(re.test(ligne), `${col}${BORNE_STOCK} devrait être vide`).toBe(true);
    }
    for (const col of ['A', 'C', 'K', 'R']) {
      const re = new RegExp(`<c r="${col}${BORNE_STOCK}"[^>]*>(<f[ >/])`);
      expect(re.test(ligne), `${col}${BORNE_STOCK} devrait porter une formule`).toBe(true);
    }
    // Q est une colonne calculée du tableau : formule dans la cellule.
    expect(new RegExp(`<c r="Q${BORNE_STOCK}"[^>]*><f`).test(ligne)).toBe(true);
  });

  it('écrit TabStock en ligne 2803 et TabSorties en ligne 183, une seule feuille change', async () => {
    const stock = await ajouterLigne(bytesBase, 'TabStock', {
      'Numéro de lot': { type: 'texte', valeur: '269999' },
      'Masse triée (g)': { type: 'nombre', valeur: 1000 },
      Remarques: { type: 'texte', valeur: 'ESSAI AUTOMATIQUE' },
    });
    expect(stock.ligne).toBe(2803);
    expect(comparerParties(zipBase, await ouvrirClasseur(stock.bytes))).toEqual({
      modifiees: [base.schemas.stock.cheminFeuille],
      ajoutees: [],
      manquantes: [],
    });
    const relu = await lireClasseur(stock.bytes);
    expect(relu.lots).toHaveLength(2802);
    expect(relu.lots.at(-1)?.numeroLot).toBe('269999');

    const sorties = await ajouterLigne(bytesBase, 'TabSorties', {
      'Numéro de lot': { type: 'texte', valeur: '269999' },
      'Poids fourni (g)': { type: 'nombre', valeur: 5 },
      Remarques: { type: 'texte', valeur: 'ESSAI AUTOMATIQUE' },
    });
    expect(sorties.ligne).toBe(183);
    expect(comparerParties(zipBase, await ouvrirClasseur(sorties.bytes))).toEqual({
      modifiees: [base.schemas.sorties.cheminFeuille],
      ajoutees: [],
      manquantes: [],
    });
    expect((await lireClasseur(sorties.bytes)).sorties).toHaveLength(182);
  }, 120_000);

  it('50 écritures successives dans TabStock : lignes 2803 à 2852, intégrité vérifiée à chaque fois', async () => {
    let courant = bytesBase;
    for (let i = 0; i < 50; i++) {
      const r = await ajouterLigne(courant, 'TabStock', {
        'Numéro de lot': { type: 'texte', valeur: `2699${String(i).padStart(2, '0')}` },
        'Masse triée (g)': { type: 'nombre', valeur: 100 + i },
        Remarques: { type: 'texte', valeur: 'ESSAI AUTOMATIQUE' },
      });
      expect(r.ligne).toBe(2803 + i);
      const diff = comparerParties(zipBase, await ouvrirClasseur(r.bytes));
      expect(diff).toEqual({
        modifiees: [base.schemas.stock.cheminFeuille],
        ajoutees: [],
        manquantes: [],
      });
      courant = r.bytes;
    }
    const relu = await lireClasseur(courant);
    expect(relu.lots).toHaveLength(2801 + 50);
    expect(relu.premiereLigneLibre.stock).toBe(2853);
  }, 900_000);
});
