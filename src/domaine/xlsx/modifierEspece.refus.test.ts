// Tout écart refuse toute la modification, avec son code : rien n'est rendu, donc rien n'est écrit.
import { beforeAll, describe, expect, it } from 'vitest';
import { avecEspeces, type EspeceFictive } from '../../../tests/fixtures/attributsV2';
import { octetsMiniV2 } from '../../../tests/fixtures/baseV2';
import type { ChampModifie, ModificationEspece } from '../especes/modification';
import type { CodeErreurEcriture } from './cellules';
import { lireClasseurV2 } from './lectureV2';
import { MESSAGE_FORMAT_ANCIEN } from './erreurs';
import { MESSAGE_CASE_FORMULE, MESSAGE_VALEUR_CHANGEE, modifierEspece } from './modifierEspece';
import { lireSchemasTables, type SchemaTableGenerique } from './schema';
import { lireTexte, ouvrirClasseur, regenererClasseur } from './zip';

// Lignes 2 à 4. La formule est en première ligne : sa colonne est classée « calculée » (D-08).
const ESPECES: readonly EspeceFictive[] = [
  {
    code: 'EXM',
    espece: 'Exemplum montanum',
    attributs: { seuilMinimal: { formule: '1+1', valeur: 2 } },
  },
  {
    code: 'SIL',
    espece: 'Silva specimen',
    attributs: { famille: 'Specimenaceae', seuilMinimal: 20, dureeConservation: 'deux ans' },
  },
  { code: 'FIC', espece: 'Ficta ripicola', attributs: { famille: 'Fictaceae' } },
];

const texte = (valeur: string) => ({ type: 'texte', valeur }) as const;
const nombre = (valeur: number) => ({ type: 'nombre', valeur }) as const;

const VIDE = { etat: 'non_renseigne' } as const;
const FAMILLE = { etat: 'renseigne', valeur: 'Specimenaceae' } as const;
const SEUIL = { etat: 'renseigne', valeur: 20 } as const;
const DUREE = { etat: 'illisible', texte: 'deux ans' } as const;

let octets: Uint8Array;

beforeAll(async () => {
  octets = await avecEspeces(octetsMiniV2(), ESPECES);
}, 120_000);

/** Ligne de « Silva specimen », juste par défaut ; `ecart` fausse ce que chaque test veut fausser. */
const silva = (
  champs: ModificationEspece['champs'],
  ecart: Partial<ModificationEspece> = {},
): ModificationEspece => ({
  ligne: 3,
  code: 'SIL',
  espece: 'Silva specimen',
  champs,
  ...ecart,
});

const port: ChampModifie = { avant: VIDE, apres: texte('Arbre') };

const refus = async (
  m: ModificationEspece,
  code: CodeErreurEcriture,
  message?: string,
): Promise<void> => {
  await expect(modifierEspece(octets, m)).rejects.toMatchObject({
    name: 'ErreurEcriture',
    code,
    ...(message === undefined ? {} : { message }),
  });
};

describe('modifierEspece, refus', () => {
  it('accepte la modification témoin, et une ligne voisine d’une formule en première ligne', async () => {
    const r = await modifierEspece(
      octets,
      silva({
        port,
        famille: { avant: FAMILLE, apres: null },
        seuilMinimal: { avant: SEUIL, apres: nombre(25) },
        dureeConservation: { avant: DUREE, apres: nombre(24) },
      }),
    );
    const lu = await lireClasseurV2(r.bytes);
    expect(lu.attributsEspeces[1]!.seuilMinimal).toEqual({ etat: 'renseigne', valeur: 25 });
    expect(lu.attributsEspeces[0]!.seuilMinimal).toMatchObject({ formule: true });
  });

  it.each<[string, Partial<ModificationEspece>]>([
    ['une autre ligne', { ligne: 4 }],
    ['une ligne hors du tableau', { ligne: 40 }],
    ['la ligne des en-têtes', { ligne: 1 }],
    ['un autre code', { code: 'FIC' }],
    ['un code absent', { code: null }],
    ['un autre nom', { espece: 'Silva Specimen' }],
  ])('refuse %s', async (_cas, ecart) => {
    await refus(silva({ port }, ecart), 'ligne_introuvable');
  });

  it.each<[string, ModificationEspece['champs']]>([
    [
      'un nombre qui a changé',
      { seuilMinimal: { avant: { etat: 'renseigne', valeur: 19 }, apres: nombre(5) } },
    ],
    ['« vide » sur une cellule remplie', { famille: { avant: VIDE, apres: texte('Autre') } }],
    ['une valeur sur une cellule vide', { milieu: { avant: FAMILLE, apres: null } }],
    [
      'un illisible avec un autre texte',
      {
        dureeConservation: {
          avant: { etat: 'illisible', texte: 'trois ans' },
          apres: nombre(36),
        },
      },
    ],
    [
      'un seul champ périmé parmi trois',
      {
        port,
        seuilMinimal: { avant: SEUIL, apres: nombre(30) },
        famille: { avant: { etat: 'renseigne', valeur: 'Ancienne' }, apres: null },
      },
    ],
  ])('refuse %s', async (_cas, champs) => {
    await refus(silva(champs), 'precondition_echouee', MESSAGE_VALEUR_CHANGEE);
  });

  it.each(['code', 'espece', 'inconnue'])('refuse d’écrire dans « %s »', async (cle) => {
    // Clé forcée : le type l'interdit, le contrôle à l'exécution aussi.
    const champs = {
      port,
      [cle]: { avant: VIDE, apres: texte('XXX') },
    } as ModificationEspece['champs'];
    await refus(silva(champs), 'colonne_non_saisissable');
  });

  it('refuse une cellule à formule, même si « avant » la décrit exactement', async () => {
    const lue = (await lireClasseurV2(octets)).attributsEspeces[0]!;
    await refus(
      {
        ligne: 2,
        code: 'EXM',
        espece: 'Exemplum montanum',
        champs: { port, seuilMinimal: { avant: lue.seuilMinimal, apres: nombre(10) } },
      },
      'colonne_formule',
      MESSAGE_CASE_FORMULE,
    );
  });

  it('refuse une cellule absente de la feuille, sans la créer', async () => {
    const zip = await ouvrirClasseur(octets);
    const schema = lireSchemasTables(zip).find((s) => s.nom === 'TabEspeces')!;
    const lettre = schema.colonnes.find((c) => c.entete === 'Port')!.lettre;
    const xml = lireTexte(zip, schema.cheminFeuille);
    const ampute = xml.replace(new RegExp(`<c r="${lettre}3" s="[0-9]+"/>`), '');
    expect(ampute).not.toBe(xml);
    const sans = await regenererClasseur(zip, new Map([[schema.cheminFeuille, ampute]]));
    await expect(modifierEspece(sans, silva({ port }))).rejects.toMatchObject({
      code: 'cellule_introuvable',
    });
  });

  it.each<[string, ModificationEspece['champs']]>([
    ['un seuil à zéro', { seuilMinimal: { avant: SEUIL, apres: nombre(0) } }],
    ['un seuil négatif', { seuilMinimal: { avant: SEUIL, apres: nombre(-1) } }],
    ['un seuil infini', { seuilMinimal: { avant: SEUIL, apres: nombre(Infinity) } }],
    ['une durée à virgule', { dureeConservation: { avant: DUREE, apres: nombre(1.5) } }],
    ['un texte dans un nombre', { seuilMinimal: { avant: SEUIL, apres: texte('30') } }],
    ['un nombre dans un texte', { famille: { avant: FAMILLE, apres: nombre(3) } }],
    ['une date', { seuilMinimal: { avant: SEUIL, apres: { type: 'date', serie: 46000 } } }],
    ['un texte d’espaces', { famille: { avant: FAMILLE, apres: texte('   ') } }],
    ['aucun champ', {}],
  ])('refuse %s', async (_cas, champs) => {
    await refus(silva(champs), 'valeur_invalide');
  });

  /** Le classeur dont une partie XML est retouchée ; la partie doit vraiment changer. */
  const retoucher = async (
    partie: (schema: SchemaTableGenerique) => string,
    changer: (xml: string, schema: SchemaTableGenerique) => string,
  ): Promise<Uint8Array> => {
    const zip = await ouvrirClasseur(octets);
    const schema = lireSchemasTables(zip).find((s) => s.nom === 'TabEspeces')!;
    const chemin = partie(schema);
    const xml = lireTexte(zip, chemin);
    const retouche = changer(xml, schema);
    expect(retouche).not.toBe(xml);
    return regenererClasseur(zip, new Map([[chemin, retouche]]));
  };

  it('refuse deux en-têtes échangés dans le tableau', async () => {
    const autres = await retoucher(
      (s) => s.cheminTable,
      (xml) =>
        xml.replace(/ name="(Port|Endémisme)"/g, (_, nom) =>
          nom === 'Port' ? ' name="Endémisme"' : ' name="Port"',
        ),
    );
    const zip = await ouvrirClasseur(autres);
    const entetes = lireSchemasTables(zip)
      .find((s) => s.nom === 'TabEspeces')!
      .colonnes.map((c) => c.entete);
    expect(entetes.indexOf('Endémisme')).toBeLessThan(entetes.indexOf('Port'));
    await expect(modifierEspece(autres, silva({ port }))).rejects.toMatchObject({
      code: 'desaccord_colonnes',
    });
  });

  // Une colonne retirée, pas ajoutée : la comparaison des noms verrait celle de trop.
  it('refuse un tableau sans sa dernière colonne', async () => {
    const ampute = await retoucher(
      (s) => s.cheminTable,
      (xml, { ref, colonnes }) => {
        const nombre = colonnes.length;
        const avantDerniere = colonnes[nombre - 2]!.lettre;
        const nouvelleRef = ref.replace(/:[A-Z]+/, `:${avantDerniere}`);
        const fin = xml.lastIndexOf('<tableColumn ');
        return (xml.slice(0, fin) + xml.slice(xml.indexOf('</tableColumns>')))
          .replace(`<tableColumns count="${nombre}"`, `<tableColumns count="${nombre - 1}"`)
          .replaceAll(`ref="${ref}"`, `ref="${nouvelleRef}"`);
      },
    );
    const schemaDe = async (o: Uint8Array) =>
      lireSchemasTables(await ouvrirClasseur(o)).find((s) => s.nom === 'TabEspeces')!;
    expect((await schemaDe(ampute)).colonnes.map((c) => c.entete)).toEqual(
      (await schemaDe(octets)).colonnes.slice(0, -1).map((c) => c.entete),
    );
    await expect(modifierEspece(ampute, silva({ port }))).rejects.toMatchObject({
      code: 'desaccord_colonnes',
    });
  });

  it('refuse un classeur dont SIRAS_FORMAT n’est pas 2', async () => {
    const autre = await retoucher(
      () => 'xl/workbook.xml',
      (xml) => xml.replace(/(<definedName\b[^>]*\bname="SIRAS_FORMAT"[^>]*>)[^<]*/, '$1="1"'),
    );
    await expect(modifierEspece(autre, silva({ port }))).rejects.toMatchObject({
      code: 'desaccord_colonnes',
      message: MESSAGE_FORMAT_ANCIEN,
    });
  });

  const corrompre = (cherche: RegExp, par: string) =>
    modifierEspece(octets, silva({ seuilMinimal: { avant: SEUIL, apres: nombre(30) } }), {
      apresEcriture: (_chemin, xml) => {
        const sortie = xml.replace(cherche, par);
        expect(sortie).not.toBe(xml);
        return sortie;
      },
    });

  it.each<[string, RegExp, string]>([
    ['une autre cellule de la table', /Fictaceae/, 'Autrement'],
    ['la cellule visée', /<v>30<\/v>/, '<v>31</v>'],
    ['un détail hors des valeurs', /<row r="4" /, '<row r="4" hidden="1" '],
  ])('refuse à la relecture si l’écriture touche %s', async (_cas, cherche, par) => {
    await expect(corrompre(cherche, par)).rejects.toMatchObject({ code: 'relecture' });
  });
});
