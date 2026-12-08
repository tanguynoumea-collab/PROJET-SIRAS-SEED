// Écriture chirurgicale sur la fixture v2 écrite par Excel : une cellule vide stylée de la première
// ligne libre se remplit par JSZip, une seule partie change, et la relecture voit la valeur.
// (L'adaptation de ecrireLigne au format v2 est la phase 6 ; ici on prouve le mécanisme.)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { comparerParties } from '../../src/domaine/xlsx/integrite';
import { lireSchemasTables, type SchemaTableGenerique } from '../../src/domaine/xlsx/schema';
import { lireTables } from '../../src/domaine/xlsx/tables';
import { lireTexte, ouvrirClasseur, regenererClasseur } from '../../src/domaine/xlsx/zip';

const fixture = resolve(__dirname, '..', 'fixtures', 'v2', 'mini-v2.xlsx');

let octets: Uint8Array;
let schema: SchemaTableGenerique;

beforeAll(async () => {
  octets = new Uint8Array(readFileSync(fixture));
  const zip = await ouvrirClasseur(octets);
  schema = lireSchemasTables(zip).find((s) => s.nom === 'TabStock')!;
}, 60_000);

describe('écriture dans une cellule vide stylée de la fixture v2', () => {
  it('remplit Identifiant et Masse triée de la première ligne libre, une seule partie modifiée', async () => {
    const zip = await ouvrirClasseur(octets);
    const premiereLibre = schema.premiereLigne + 29;
    const colonne = (entete: string): string => {
      const c = schema.colonnes.find((x) => x.entete === entete);
      if (c === undefined) throw new Error(`Colonne ${entete} absente`);
      return c.lettre;
    };
    const refId = `${colonne('Identifiant')}${premiereLibre}`;
    const refMasse = `${colonne('Masse triée (g)')}${premiereLibre}`;

    let xml = lireTexte(zip, schema.cheminFeuille);
    const remplacer = (ref: string, fabrique: (style: string) => string): void => {
      const motif = new RegExp(`<c r="${ref}" s="([0-9]+)"/>`, 'g');
      const trouvees = [...xml.matchAll(motif)];
      expect(trouvees, `cellule vide stylée ${ref}`).toHaveLength(1);
      xml = xml.replace(motif, (_t, style: string) => fabrique(style));
    };
    remplacer(
      refId,
      (s) => `<c r="${refId}" s="${s}" t="inlineStr"><is><t>TST-269999</t></is></c>`,
    );
    remplacer(refMasse, (s) => `<c r="${refMasse}" s="${s}"><v>12.5</v></c>`);

    const nouveau = await regenererClasseur(zip, new Map([[schema.cheminFeuille, xml]]));
    const apres = await ouvrirClasseur(nouveau);
    const comparaison = comparerParties(zip, apres);
    expect(comparaison.modifiees).toEqual([schema.cheminFeuille]);
    expect(comparaison.ajoutees).toEqual([]);
    expect(comparaison.manquantes).toEqual([]);

    const { tables, erreurs } = await lireTables(nouveau, { tables: ['TabStock'] });
    expect(erreurs).toEqual([]);
    const ligne = tables.get('TabStock')!.lignes.find((l) => l.ligne === premiereLibre);
    expect(ligne, `ligne ${premiereLibre}`).toBeDefined();
    expect(ligne!.valeurs['Identifiant']).toBe('TST-269999');
    expect(ligne!.valeurs['Masse triée (g)']).toBe(12.5);
    // Les colonnes calculées gardent leur cache vide : l'app recalcule elle-même (règle de lecture du cycle 1).
    for (const entete of ['Restant trié (g)', 'Statut', 'Graines disponibles']) {
      expect(ligne!.valeurs[entete], entete).toBeNull();
    }
  });
});
