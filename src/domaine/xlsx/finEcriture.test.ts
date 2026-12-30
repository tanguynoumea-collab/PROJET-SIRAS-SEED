import { beforeAll, describe, expect, it, vi } from 'vitest';
import { octetsMiniV2 } from '../../../tests/fixtures/baseV2';
import { construireCellule, localiserCellule, type Patch } from './cellules';
import { finaliserEcriture, type FeuilleEcrite } from './finEcriture';
import { comparerParties } from './integrite';
import { lireSchemasTables } from './schema';
import { lireTexte, ouvrirClasseur, type ZipClasseur } from './zip';

let zip: ZipClasseur;
let chemin: string;
let origine: string;
let xml: string;
let patch: Patch;
beforeAll(async () => {
  zip = await ouvrirClasseur(octetsMiniV2());
  const schema = lireSchemasTables(zip).find((s) => s.nom === 'TabEspeces');
  chemin = schema?.cheminFeuille ?? '';
  origine = lireTexte(zip, chemin);
  const cible = localiserCellule(origine, 'B2');
  const apres = construireCellule('B2', undefined, { type: 'texte', valeur: 'Valeur fictive' });
  xml = origine.slice(0, cible.debut) + apres + origine.slice(cible.fin);
  patch = { cellule: 'B2', avant: cible.element, apres };
});

const feuilles = (patchs: Patch[]) =>
  new Map<string, FeuilleEcrite>([[chemin, { origine, xml, patchs }]]);

describe('finaliserEcriture', () => {
  it('rend un classeur où seule la feuille donnée diffère', async () => {
    const octets = await finaliserEcriture(zip, feuilles([patch]));
    const relu = await ouvrirClasseur(octets);
    expect(comparerParties(zip, relu)).toEqual({
      modifiees: [chemin],
      ajoutees: [],
      manquantes: [],
    });
    expect(lireTexte(relu, chemin)).toBe(xml);
  });

  it("refuse un patch qui ne redonne pas l'origine, avant tout crochet", async () => {
    const crochet = vi.fn((_c: string, x: string) => x);
    const faux = { ...patch, avant: '<c r="B2"/>' };
    await expect(finaliserEcriture(zip, feuilles([faux]), crochet)).rejects.toMatchObject({
      code: 'integrite',
      message: `Les patchs de ${chemin} ne sont pas réversibles.`,
    });
    expect(crochet).not.toHaveBeenCalled();
  });

  it('applique le crochet après le contrôle de réversibilité', async () => {
    // Le crochet casse la réversibilité : le classeur est pourtant rendu, donc le contrôle est déjà passé.
    const entrees = feuilles([patch]);
    const octets = await finaliserEcriture(zip, entrees, (_c, x) =>
      x.replace('Valeur fictive', 'Valeur du crochet'),
    );
    expect(lireTexte(await ouvrirClasseur(octets), chemin)).toContain('Valeur du crochet');
    expect(entrees.get(chemin)?.xml).toBe(xml);
  });
});
