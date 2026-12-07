import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../tests/fixtures/chemins';
import { valeursLigneSortie } from '../../src/domaine/sorties/valeurs';
import { ajouterLigne } from '../../src/domaine/xlsx/ajouterLigne';
import { ouvrirClasseur, regenererClasseur, lireTexte } from '../../src/domaine/xlsx/zip';
import { analyserSortiesAjoutees } from './sortiesAjoutees';

const mini = (): Uint8Array => new Uint8Array(readFileSync(CHEMIN_MINI));

const ligne1 = valeursLigneSortie({
  numeroLot: '252401',
  dateSerie: 46363,
  poidsG: 12.5,
  destination: 'Pépinière',
  remarque: null,
});

describe('analyserSortiesAjoutees sur le mini-classeur', () => {
  it('juge une sortie ajoutée : numéro en texte, A à D remplies, formule F intacte', async () => {
    const r = await ajouterLigne(mini(), 'TabSorties', ligne1);
    expect(await analyserSortiesAjoutees(r.bytes, r.ligne)).toEqual([
      {
        ligne: r.ligne,
        numeroLotTexte: true,
        colonnesSaisieRemplies: ['A', 'B', 'C', 'D'],
        formuleFIntacte: true,
        poidsNegatif: false,
      },
    ]);
  });

  it('repère une rectification à poids négatif avec remarque', async () => {
    const r1 = await ajouterLigne(mini(), 'TabSorties', ligne1);
    const r2 = await ajouterLigne(
      r1.bytes,
      'TabSorties',
      valeursLigneSortie({
        numeroLot: '252401',
        dateSerie: 46363,
        poidsG: -12.5,
        destination: 'Pépinière',
        remarque: 'Rectification',
      }),
    );
    const analyse = await analyserSortiesAjoutees(r2.bytes, r1.ligne);
    expect(analyse).toHaveLength(2);
    expect(analyse[1]?.poidsNegatif).toBe(true);
    expect(analyse[1]?.colonnesSaisieRemplies).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('rend un tableau vide quand rien n’a été ajouté', async () => {
    expect(await analyserSortiesAjoutees(mini(), 1e9)).toEqual([]);
  });

  it('signale un numéro de lot écrit en nombre', async () => {
    const base = await ajouterLigne(mini(), 'TabSorties', ligne1);
    const zip = await ouvrirClasseur(base.bytes);
    const xml = lireTexte(zip, base.cheminFeuille).replace(
      /<c r="A([0-9]+)"([^>]*?) t="inlineStr"><is><t>252401<\/t><\/is><\/c>/,
      '<c r="A$1"$2><v>252401</v></c>',
    );
    const modifie = await regenererClasseur(zip, new Map([[base.cheminFeuille, xml]]));
    const analyse = await analyserSortiesAjoutees(modifie, base.ligne);
    expect(analyse).toHaveLength(1);
    expect(analyse[0]?.numeroLotTexte).toBe(false);
  });

  it('ne rend aucune valeur de cellule', async () => {
    const r = await ajouterLigne(mini(), 'TabSorties', ligne1);
    const json = JSON.stringify(await analyserSortiesAjoutees(r.bytes, r.ligne));
    expect(json).not.toContain('252401');
    expect(json).not.toContain('Pépinière');
  });
});
