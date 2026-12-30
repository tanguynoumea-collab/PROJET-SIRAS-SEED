// Renseigner, corriger, vider dans TabEspeces, et la preuve que rien d'autre ne bouge (critère 5).
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { avecEspeces, type EspeceFictive } from '../../../tests/fixtures/attributsV2';
import { baseSyntheseV2 } from '../../../tests/fixtures/baseSyntheseV2';
import type { CleAttribut } from '../especes/attributs';
import type { ChampModifie, ModificationEspece } from '../especes/modification';
import type { ClasseurV2 } from '../modele/typesV2';
import { annulerPatchs, localiserCellule } from './cellules';
import { comparerParties } from './integrite';
import { lireClasseurV2 } from './lectureV2';
import { modifierEspece } from './modifierEspece';
import { lireSchemasTables } from './schema';
import { lireTexte, ouvrirClasseur } from './zip';

// Lignes 2 à 6 du tableau. Espèces et valeurs inventées.
const ESPECES: readonly EspeceFictive[] = [
  {
    code: 'GTA',
    espece: 'Genre-test alpha',
    attributs: { milieu: 'Milieu fictif', seuilMinimal: 5000 },
  },
  { code: 'GTB', espece: 'Genre-test beta', attributs: { dureeConservation: 60 } },
  {
    code: 'EMO',
    espece: 'Exemplum montanum',
    attributs: { dureeConservation: { erreur: '#VALUE!' }, seuilMinimal: 'beaucoup' },
  },
  {
    code: 'SSP',
    espece: 'Silva specimen',
    attributs: { dureeConservation: 'deux ans', seuilMinimal: 900 },
  },
  {
    code: 'HAB',
    espece: 'Herba absens',
    attributs: { famille: 'Famille fictive', seuilMinimal: { formule: '1+1', valeur: 2 } },
  },
];

const texte = (valeur: string) => ({ type: 'texte', valeur }) as const;
const nombre = (valeur: number) => ({ type: 'nombre', valeur }) as const;

let octets: Uint8Array;
let avant: ClasseurV2;
let feuille = '';
let xmlAvant = '';

beforeAll(async () => {
  octets = await avecEspeces(await baseSyntheseV2(), ESPECES);
  avant = await lireClasseurV2(octets);
  const zip = await ouvrirClasseur(octets);
  feuille = lireSchemasTables(zip).find((s) => s.nom === 'TabEspeces')!.cheminFeuille;
  xmlAvant = lireTexte(zip, feuille);
}, 120_000);

/** Modification de la ligne donnée, « avant » pris dans la base lue. */
function modification(
  ligne: number,
  apres: Partial<Record<CleAttribut, ChampModifie['apres']>>,
): ModificationEspece {
  const e = avant.attributsEspeces.find((a) => a.ligne === ligne)!;
  const champs: Partial<Record<CleAttribut, ChampModifie>> = {};
  for (const [cle, v] of Object.entries(apres) as [CleAttribut, ChampModifie['apres']][]) {
    champs[cle] = { avant: e[cle], apres: v };
  }
  return { ligne, code: e.code, espece: e.espece, champs };
}

const style = (xml: string, ref: string): string | undefined =>
  / s="([0-9]+)"/.exec(localiserCellule(xml, ref).element)?.[1];

const xmlDe = async (b: Uint8Array): Promise<string> => lireTexte(await ouvrirClasseur(b), feuille);

const attribut = (c: ClasseurV2, ligne: number, cle: CleAttribut) =>
  c.attributsEspeces.find((a) => a.ligne === ligne)![cle];

/** Tout sauf les attributs visés doit être resté tel quel. */
function sansVises(c: ClasseurV2, ligne: number, cles: readonly string[]) {
  return c.attributsEspeces.map((a) =>
    Object.fromEntries(Object.entries(a).filter(([k]) => a.ligne !== ligne || !cles.includes(k))),
  );
}

describe('modifierEspece', () => {
  it('renseigne, corrige et vide en une opération, et seule la feuille « Espèces » change', async () => {
    const m = modification(2, {
      famille: texte('Famille nouvelle & <fictive>'),
      dureeConservation: nombre(18),
      seuilMinimal: nombre(4000.25),
      milieu: null,
    });
    const r = await modifierEspece(octets, m);

    const diff = comparerParties(await ouvrirClasseur(octets), await ouvrirClasseur(r.bytes));
    expect(diff).toEqual({ modifiees: [feuille], ajoutees: [], manquantes: [] });
    expect(r.cheminFeuille).toBe(feuille);

    const apres = await lireClasseurV2(r.bytes);
    expect(attribut(apres, 2, 'famille')).toEqual({
      etat: 'renseigne',
      valeur: 'Famille nouvelle & <fictive>',
    });
    expect(attribut(apres, 2, 'dureeConservation')).toEqual({ etat: 'renseigne', valeur: 18 });
    expect(attribut(apres, 2, 'seuilMinimal')).toEqual({ etat: 'renseigne', valeur: 4000.25 });
    expect(attribut(apres, 2, 'milieu')).toEqual({ etat: 'non_renseigne' });

    expect(apres.lots).toEqual(avant.lots);
    expect(apres.mouvements).toEqual(avant.mouvements);
    expect(apres.tests).toEqual(avant.tests);
    expect(apres.listes).toEqual(avant.listes);
    const cles = Object.keys(m.champs);
    expect(sansVises(apres, 2, cles)).toEqual(sansVises(avant, 2, cles));

    const xml = await xmlDe(r.bytes);
    expect(annulerPatchs(xml, r.patchs)).toBe(xmlAvant);
    expect(r.patchs).toHaveLength(4);
    for (const p of r.patchs) {
      expect(style(xml, p.cellule)).toBeDefined();
      expect(style(xml, p.cellule)).toBe(style(xmlAvant, p.cellule));
    }
    const vide = r.patchs.filter((p) => /^<c r="[A-Z]+2" s="[0-9]+"\/>$/.test(p.apres));
    expect(vide).toHaveLength(1);
  });

  it('vide une durée : la cellule reste, vide, avec son style', async () => {
    const r = await modifierEspece(octets, modification(3, { dureeConservation: null }));
    const ref = r.patchs[0]!.cellule;
    expect(localiserCellule(await xmlDe(r.bytes), ref).element).toBe(
      `<c r="${ref}" s="${style(xmlAvant, ref)}"/>`,
    );
    const apres = await lireClasseurV2(r.bytes);
    expect(attribut(apres, 3, 'dureeConservation')).toEqual({ etat: 'non_renseigne' });
  });

  it('corrige une valeur illisible et une cellule en erreur Excel', async () => {
    expect(attribut(avant, 4, 'dureeConservation')).toEqual({
      etat: 'illisible',
      texte: '#VALUE!',
    });
    const r = await modifierEspece(
      octets,
      modification(4, { dureeConservation: nombre(36), seuilMinimal: nombre(12.5) }),
    );
    const apres = await lireClasseurV2(r.bytes);
    expect(attribut(apres, 4, 'dureeConservation')).toEqual({ etat: 'renseigne', valeur: 36 });
    expect(attribut(apres, 4, 'seuilMinimal')).toEqual({ etat: 'renseigne', valeur: 12.5 });
  });

  it('vide une valeur illisible et une cellule en erreur Excel', async () => {
    const r = await modifierEspece(
      octets,
      modification(4, { dureeConservation: null, seuilMinimal: null }),
    );
    const apres = await lireClasseurV2(r.bytes);
    expect(attribut(apres, 4, 'dureeConservation')).toEqual({ etat: 'non_renseigne' });
    expect(attribut(apres, 4, 'seuilMinimal')).toEqual({ etat: 'non_renseigne' });
  });

  it('modifie la ligne voisine d’une formule, qui reste en place', async () => {
    const r = await modifierEspece(octets, modification(6, { famille: texte('Autre famille') }));
    const apres = await lireClasseurV2(r.bytes);
    expect(attribut(apres, 6, 'famille')).toEqual({ etat: 'renseigne', valeur: 'Autre famille' });
    expect(attribut(apres, 6, 'seuilMinimal')).toEqual(attribut(avant, 6, 'seuilMinimal'));
    expect(await xmlDe(r.bytes)).toContain('<f>1+1</f>');
  });

  it('remplacerCellules n’est utilisée nulle part ailleurs dans src/', () => {
    const racine = join(__dirname, '..', '..');
    const fautifs = (readdirSync(racine, { recursive: true }) as string[]).filter(
      (f) =>
        /\.tsx?$/.test(f) &&
        !/^modifierEspece(\.[a-z]+)?(\.test)?\.ts$/.test(basename(f)) &&
        readFileSync(join(racine, f), 'utf8').includes('remplacerCellules'),
    );
    expect(fautifs).toEqual([]);
  });
});
