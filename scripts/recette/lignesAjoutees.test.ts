import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../tests/fixtures/chemins';
import { ajouterLigne } from '../../src/domaine/xlsx/ajouterLigne';
import { lireClasseur } from '../../src/domaine/xlsx/lecture';
import { analyserLignesAjoutees } from './lignesAjoutees';

const mini = (): Uint8Array => new Uint8Array(readFileSync(CHEMIN_MINI));

describe('analyserLignesAjoutees sur le mini-classeur', () => {
  it('juge une ligne ajoutée : numéro en texte, saisie remplie, formules intactes', async () => {
    const r = await ajouterLigne(mini(), 'TabStock', {
      'Numéro de lot': { type: 'texte', valeur: '269901' },
      'Date de réception': { type: 'date', serie: 46360 },
      'Masse brute (g)': { type: 'nombre', valeur: 1250 },
    });
    const analyse = await analyserLignesAjoutees(r.bytes, r.ligne);
    expect(analyse).toEqual([
      {
        ligne: r.ligne,
        numeroLotTexte: true,
        colonnesSaisieRemplies: ['B', 'E', 'I'],
        colonnesFormuleIntactes: true,
      },
    ]);
  });

  it('rend un tableau vide quand rien n’a été ajouté', async () => {
    const octets = mini();
    const classeur = await lireClasseur(octets);
    expect(await analyserLignesAjoutees(octets, classeur.premiereLigneLibre.stock ?? 1e9)).toEqual(
      [],
    );
  });

  it('signale un numéro de lot écrit en nombre', async () => {
    const base = await ajouterLigne(mini(), 'TabStock', {
      'Numéro de lot': { type: 'texte', valeur: '269901' },
    });
    const { ouvrirClasseur, regenererClasseur, lireTexte } =
      await import('../../src/domaine/xlsx/zip');
    const zip = await ouvrirClasseur(base.bytes);
    const xml = lireTexte(zip, base.cheminFeuille).replace(
      /<c r="B([0-9]+)"([^>]*?) t="inlineStr"><is><t>269901<\/t><\/is><\/c>/,
      '<c r="B$1"$2><v>269901</v></c>',
    );
    const modifie = await regenererClasseur(zip, new Map([[base.cheminFeuille, xml]]));
    const analyse = await analyserLignesAjoutees(modifie, base.ligne);
    expect(analyse).toHaveLength(1);
    expect(analyse[0]?.numeroLotTexte).toBe(false);
  });
});
