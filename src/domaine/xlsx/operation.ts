// Noyau d'écriture du format v2 : complétions de cellules et ajouts de lignes en une seule
// opération. Un seul zip régénéré, contrôle d'intégrité, relecture : un échec n'écrit rien.
import { tableV2 } from '../modele/colonnesV2';
import type { ValeurCellule } from '../modele/types';
import type { NomTableV2 } from '../modele/typesV2';
import { ErreurEcriture, annulerPatchs, nettoyerTexte, type Patch } from './cellules';
import {
  localiserLigneParIdentifiant,
  verifierAttendu,
  type CompletionLigne,
} from './completerLigne';
import { completerCellulesV2, ecrireLignesV2 } from './ecritureV2';
import { MESSAGE_FORMAT_ANCIEN } from './erreurs';
import { detecterFormat } from './format';
import { comparerParties } from './integrite';
import { lireSchemasTables } from './schema';
import { lireTables, type ValeurLue } from './tables';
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

export interface OperationV2 {
  completions: readonly CompletionLigne[];
  ajouts: readonly LigneAEcrire[];
}

export interface ResultatOperationV2 extends ResultatAjoutV2 {
  lignesCompletees: number[];
}

/** Retour à la ligne normalisé : la relecture ne distingue pas \r\n de \n. */
const normaliser = (s: string): string => s.replace(/\r\n?/g, '\n');

/** La valeur relue correspond-elle à la valeur écrite ? */
export function valeurRelueConforme(lue: ValeurLue | undefined, v: ValeurCellule): boolean {
  switch (v.type) {
    case 'texte':
      return typeof lue === 'string' && normaliser(lue) === normaliser(nettoyerTexte(v.valeur));
    case 'nombre':
      return typeof lue === 'number' && Math.abs(lue - v.valeur) < 1e-9;
    case 'date':
      return typeof lue === 'number' && lue === v.serie;
  }
}

/** Deux valeurs relues sont-elles identiques (null et absent se valent) ? */
function memeValeur(a: ValeurLue | undefined, b: ValeurLue | undefined): boolean {
  const x = a ?? null;
  const y = b ?? null;
  if (typeof x === 'number' && typeof y === 'number') return Math.abs(x - y) < 1e-9;
  if (typeof x === 'string' && typeof y === 'string') return normaliser(x) === normaliser(y);
  return x === y;
}

export async function appliquerOperation(
  bytes: Uint8Array,
  op: OperationV2,
  options?: { apresEcriture?: (cheminFeuille: string, xml: string) => string },
): Promise<ResultatOperationV2> {
  if (op.completions.length === 0 && op.ajouts.length === 0) {
    throw new ErreurEcriture('valeur_invalide', 'Aucune ligne à écrire.');
  }
  const vues = new Set<number>();
  for (const c of op.completions) {
    if (vues.has(c.ligneAttendue)) {
      throw new ErreurEcriture(
        'valeur_invalide',
        `La ligne ${c.ligneAttendue} est complétée deux fois dans la même opération.`,
      );
    }
    vues.add(c.ligneAttendue);
  }

  const zip = await ouvrirClasseur(bytes);
  if (detecterFormat(zip) !== 'v2') {
    throw new ErreurEcriture('desaccord_colonnes', MESSAGE_FORMAT_ANCIEN);
  }
  const schemas = lireSchemasTables(zip);
  const schemaDe = (table: string) => {
    const schema = schemas.find((s) => s.nom === table);
    if (schema === undefined) {
      throw new ErreurEcriture('desaccord_colonnes', `Le tableau ${table} est introuvable.`);
    }
    return schema;
  };

  // Préconditions : lecture unique, localisation par identifiant, valeurs d'avant mémorisées.
  const avant = new Map<number, Record<string, ValeurLue>>();
  if (op.completions.length > 0) {
    const lu = await lireTables(bytes, { tables: ['TabStock'], saisieSeulement: true });
    const lignes = lu.tables.get('TabStock')?.lignes ?? [];
    for (const c of op.completions) {
      const ligne = localiserLigneParIdentifiant(lignes, c.identifiant, c.ligneAttendue);
      verifierAttendu(ligne, c.attendu);
      avant.set(ligne.ligne, { ...ligne.valeurs });
    }
  }

  const resultat: Record<NomTableV2, number[]> = { TabStock: [], TabMouvements: [], TabTests: [] };
  const patchsParFeuille = new Map<string, Patch[]>();
  const origines = new Map<string, string>();
  const feuilles = new Map<string, string>();
  const courant = (chemin: string): string => {
    const x = feuilles.get(chemin);
    if (x !== undefined) return x;
    const o = lireTexte(zip, chemin);
    origines.set(chemin, o);
    return o;
  };
  const noter = (chemin: string, xml: string, patchs: Patch[]): void => {
    feuilles.set(chemin, xml);
    patchsParFeuille.set(chemin, [...(patchsParFeuille.get(chemin) ?? []), ...patchs]);
  };

  // Complétions d'abord, puis ajouts sur le XML éventuellement déjà complété.
  const patchs: Patch[] = [];
  for (const c of op.completions) {
    const schema = schemaDe(c.table);
    const r = completerCellulesV2(
      courant(schema.cheminFeuille),
      schema,
      tableV2(c.table),
      c.ligneAttendue,
      c.valeurs,
    );
    noter(schema.cheminFeuille, r.xml, r.patchs);
    patchs.push(...r.patchs);
  }

  const parTable = new Map<NomTableV2, Readonly<Record<string, ValeurCellule>>[]>();
  for (const l of op.ajouts) {
    const groupe = parTable.get(l.table) ?? [];
    groupe.push(l.valeurs);
    parTable.set(l.table, groupe);
  }
  const attendues = new Map<
    NomTableV2,
    { numero: number; valeurs: Readonly<Record<string, ValeurCellule>> }[]
  >();
  for (const [table, groupe] of parTable) {
    const schema = schemaDe(table);
    const ecrit = ecrireLignesV2(courant(schema.cheminFeuille), schema, tableV2(table), groupe);
    noter(schema.cheminFeuille, ecrit.xml, ecrit.patchs);
    resultat[table] = ecrit.lignes;
    patchs.push(...ecrit.patchs);
    attendues.set(
      table,
      groupe.map((valeurs, i) => ({ numero: ecrit.lignes[i] as number, valeurs })),
    );
  }

  // Les patchs doivent redonner chaque feuille d'origine, avant tout crochet de test.
  for (const [chemin, xml] of feuilles) {
    if (annulerPatchs(xml, patchsParFeuille.get(chemin) ?? []) !== origines.get(chemin)) {
      throw new ErreurEcriture('integrite', `Les patchs de ${chemin} ne sont pas réversibles.`);
    }
  }
  if (options?.apresEcriture !== undefined) {
    for (const [chemin, xml] of [...feuilles]) {
      feuilles.set(chemin, options.apresEcriture(chemin, xml));
    }
  }

  const nouveau = await regenererClasseur(zip, feuilles);
  const zipNouveau = await ouvrirClasseur(nouveau);

  // Seules les feuilles touchées peuvent différer.
  const diff = comparerParties(zip, zipNouveau);
  const autres = diff.modifiees.filter((c) => !feuilles.has(c));
  if (autres.length > 0 || diff.ajoutees.length > 0 || diff.manquantes.length > 0) {
    throw new ErreurEcriture(
      'integrite',
      `Contrôle d'intégrité échoué : parties modifiées ${autres.join(', ') || 'aucune'}, ajoutées ${diff.ajoutees.join(', ') || 'aucune'}, manquantes ${diff.manquantes.join(', ') || 'aucune'}.`,
    );
  }

  // Relecture : lignes ajoutées, cellules complétées, reste de la ligne inchangé.
  const tablesTouchees: string[] = [...parTable.keys()];
  if (op.completions.length > 0 && !tablesTouchees.includes('TabStock')) {
    tablesTouchees.push('TabStock');
  }
  let relu: Awaited<ReturnType<typeof lireTables>>;
  try {
    relu = await lireTables(nouveau, { tables: tablesTouchees, saisieSeulement: true });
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
        if (!valeurRelueConforme(trouvee.valeurs[entete], v)) {
          throw new ErreurEcriture(
            'relecture',
            `La relecture de « ${entete} » (ligne ${numero}) ne correspond pas à la valeur écrite.`,
          );
        }
      }
    }
  }
  for (const c of op.completions) {
    const lue = relu.tables.get('TabStock')?.lignes.find((l) => l.ligne === c.ligneAttendue);
    const origine = avant.get(c.ligneAttendue);
    const mauvaise = (): ErreurEcriture =>
      new ErreurEcriture(
        'relecture',
        `La relecture de la ligne ${c.ligneAttendue} ne correspond pas : l'écriture est refusée.`,
      );
    if (lue === undefined || origine === undefined) throw mauvaise();
    for (const [entete, v] of Object.entries(c.valeurs)) {
      if (!valeurRelueConforme(lue.valeurs[entete], v)) throw mauvaise();
    }
    const entetes = new Set([...Object.keys(origine), ...Object.keys(lue.valeurs)]);
    for (const entete of entetes) {
      if (entete in c.valeurs) continue;
      if (!memeValeur(origine[entete], lue.valeurs[entete])) throw mauvaise();
    }
  }

  return {
    bytes: nouveau,
    lignes: resultat,
    patchs,
    cheminsFeuilles: [...feuilles.keys()],
    lignesCompletees: op.completions.map((c) => c.ligneAttendue),
  };
}
