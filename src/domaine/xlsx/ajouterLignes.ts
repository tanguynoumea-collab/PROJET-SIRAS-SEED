// Ajout de lignes au classeur v2 : écriture chirurgicale, contrôle d'intégrité, relecture.
// Seul chemin d'écriture du format v2. Un seul zip régénéré par opération : une réception écrit son lot
// et ses tests ensemble ou rien.
import { tableV2 } from '../modele/colonnesV2';
import type { ValeurCellule } from '../modele/types';
import type { NomTableV2 } from '../modele/typesV2';
import { ErreurEcriture, nettoyerTexte, type Patch } from './cellules';
import { ecrireLignesV2 } from './ecritureV2';
import { MESSAGE_FORMAT_ANCIEN } from './erreurs';
import { detecterFormat } from './format';
import { comparerParties } from './integrite';
import { lireSchemasTables } from './schema';
import { lireTables } from './tables';
import { lireTexte, ouvrirClasseur, regenererClasseur } from './zip';

export interface LigneAEcrire {
  table: NomTableV2;
  valeurs: Readonly<Record<string, ValeurCellule>>;
}

export interface ResultatAjoutV2 {
  bytes: Uint8Array;
  lignes: Record<NomTableV2, number[]>;
  patchs: Patch[];
  cheminsFeuilles: string[];
}

/** Retour à la ligne normalisé : la relecture ne distingue pas \r\n de \n. */
const normaliser = (s: string): string => s.replace(/\r\n?/g, '\n');

export async function ajouterLignes(
  bytes: Uint8Array,
  lignes: readonly LigneAEcrire[],
  options?: { apresEcriture?: (cheminFeuille: string, xml: string) => string },
): Promise<ResultatAjoutV2> {
  if (lignes.length === 0) {
    throw new ErreurEcriture('valeur_invalide', 'Aucune ligne à écrire.');
  }
  const zip = await ouvrirClasseur(bytes);
  if (detecterFormat(zip) !== 'v2') {
    throw new ErreurEcriture('desaccord_colonnes', MESSAGE_FORMAT_ANCIEN);
  }
  const schemas = lireSchemasTables(zip);

  // Regroupement par table, ordre conservé.
  const parTable = new Map<NomTableV2, Readonly<Record<string, ValeurCellule>>[]>();
  for (const l of lignes) {
    const groupe = parTable.get(l.table) ?? [];
    groupe.push(l.valeurs);
    parTable.set(l.table, groupe);
  }

  // Toutes les tables sont calculées avant la moindre régénération.
  const resultat: Record<NomTableV2, number[]> = { TabStock: [], TabMouvements: [], TabTests: [] };
  const patchs: Patch[] = [];
  const feuilles = new Map<string, string>();
  const attendues = new Map<
    NomTableV2,
    { numero: number; valeurs: Readonly<Record<string, ValeurCellule>> }[]
  >();
  for (const [table, groupe] of parTable) {
    const schema = schemas.find((s) => s.nom === table);
    if (schema === undefined) {
      throw new ErreurEcriture('desaccord_colonnes', `Le tableau ${table} est introuvable.`);
    }
    const ecrit = ecrireLignesV2(
      lireTexte(zip, schema.cheminFeuille),
      schema,
      tableV2(table),
      groupe,
    );
    const xml =
      options?.apresEcriture === undefined
        ? ecrit.xml
        : options.apresEcriture(schema.cheminFeuille, ecrit.xml);
    feuilles.set(schema.cheminFeuille, xml);
    resultat[table] = ecrit.lignes;
    patchs.push(...ecrit.patchs);
    attendues.set(
      table,
      groupe.map((valeurs, i) => ({ numero: ecrit.lignes[i] as number, valeurs })),
    );
  }

  const nouveau = await regenererClasseur(zip, feuilles);
  const zipNouveau = await ouvrirClasseur(nouveau);

  // Seules les feuilles cibles peuvent différer.
  const diff = comparerParties(zip, zipNouveau);
  const autres = diff.modifiees.filter((c) => !feuilles.has(c));
  if (autres.length > 0 || diff.ajoutees.length > 0 || diff.manquantes.length > 0) {
    throw new ErreurEcriture(
      'integrite',
      `Contrôle d'intégrité échoué : parties modifiées ${autres.join(', ') || 'aucune'}, ajoutées ${diff.ajoutees.join(', ') || 'aucune'}, manquantes ${diff.manquantes.join(', ') || 'aucune'}.`,
    );
  }

  // Relecture des lignes écrites.
  let relu: Awaited<ReturnType<typeof lireTables>>;
  try {
    relu = await lireTables(nouveau, { tables: [...parTable.keys()], saisieSeulement: true });
  } catch (e) {
    throw new ErreurEcriture(
      'relecture',
      `Le classeur écrit est illisible : ${e instanceof Error ? e.message : 'erreur inconnue'}`,
    );
  }
  for (const [table, ecrites] of attendues) {
    const lue = relu.tables.get(table);
    for (const { numero, valeurs } of ecrites) {
      const trouvee = lue?.lignes.find((l) => l.ligne === numero);
      if (trouvee === undefined) {
        throw new ErreurEcriture(
          'relecture',
          `La ligne ${numero} écrite est introuvable à la relecture.`,
        );
      }
      for (const [entete, v] of Object.entries(valeurs)) {
        const l = trouvee.valeurs[entete];
        let ok = false;
        switch (v.type) {
          case 'texte':
            ok = typeof l === 'string' && normaliser(l) === normaliser(nettoyerTexte(v.valeur));
            break;
          case 'nombre':
            ok = typeof l === 'number' && Math.abs(l - v.valeur) < 1e-9;
            break;
          case 'date':
            ok = typeof l === 'number' && l === v.serie;
            break;
        }
        if (!ok) {
          throw new ErreurEcriture(
            'relecture',
            `La relecture de « ${entete} » (ligne ${numero}) ne correspond pas à la valeur écrite.`,
          );
        }
      }
    }
  }

  return { bytes: nouveau, lignes: resultat, patchs, cheminsFeuilles: [...feuilles.keys()] };
}
