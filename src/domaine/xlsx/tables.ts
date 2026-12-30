// Lecteur générique de tableaux : relit N tableaux d'un classeur, colonnes calculées comprises
// (valeurs en cache). Sert à la relecture du v2 ; `lireClasseur` (v1) reste inchangé.
import type { CellObject } from 'xlsx';
import { ErreurLecture } from './erreurs';
import { cellulesAvecFormule, lireSchemasTables, type SchemaTableGenerique } from './schema';
import { lireTexte, ouvrirClasseur } from './zip';

export type ValeurLue = string | number | boolean | null;
export interface LigneLue {
  ligne: number;
  valeurs: Record<string, ValeurLue>;
}
export interface TableLue {
  schema: SchemaTableGenerique;
  lignes: LigneLue[];
  lignesVides: number;
}
export interface CelluleEnErreur {
  table: string;
  ligne: number;
  entete: string;
  code: string;
}
export interface CelluleAvecFormule {
  table: string;
  ligne: number;
  entete: string;
}

export async function lireTables(
  bytes: Uint8Array,
  options: {
    tables?: readonly string[];
    garderVides?: boolean;
    saisieSeulement?: boolean;
    /** Nom du tableau → en-têtes lus cellule par cellule, même si la colonne est calculée (D-08). */
    parCellule?: Readonly<Record<string, readonly string[]>>;
  } = {},
): Promise<{
  tables: Map<string, TableLue>;
  erreurs: CelluleEnErreur[];
  formules: CelluleAvecFormule[];
}> {
  const zip = await ouvrirClasseur(bytes);
  const tous = lireSchemasTables(zip);
  let schemas = tous;
  if (options.tables !== undefined) {
    schemas = options.tables.map((nom) => {
      const s = tous.find((x) => x.nom === nom);
      if (s === undefined) {
        throw new ErreurLecture(
          'table_absente',
          `Le tableau ${nom} est introuvable dans le classeur.`,
        );
      }
      return s;
    });
  }

  const XLSX = await import('xlsx');
  const classeur = XLSX.read(bytes, {
    type: 'array',
    cellDates: false,
    cellFormula: false,
    cellHTML: false,
    cellStyles: false,
    dense: true,
    sheets: [...new Set(schemas.map((s) => s.feuille))],
  });

  const tables = new Map<string, TableLue>();
  const erreurs: CelluleEnErreur[] = [];
  const formules: CelluleAvecFormule[] = [];
  for (const schema of schemas) {
    const parCellule = options.parCellule?.[schema.nom];
    // SheetJS (`cellFormula: false`) ne dit pas qu'une cellule porte une formule : on lit le XML.
    const avecFormule =
      parCellule === undefined
        ? undefined
        : cellulesAvecFormule(lireTexte(zip, schema.cheminFeuille));
    const feuille = classeur.Sheets[schema.feuille];
    const donnees = feuille?.['!data'];
    const lignes: LigneLue[] = [];
    let lignesVides = 0;
    const fin = schema.derniereLigne;
    for (let r = schema.premiereLigne; r <= fin; r++) {
      const valeurs: Record<string, ValeurLue> = {};
      let saisie = false;
      for (const c of schema.colonnes) {
        // saisieSeulement : les colonnes calculées (valeurs en cache) ne sont ni lues ni signalées,
        // sauf celles lues cellule par cellule.
        const detaillee = parCellule?.includes(c.entete) === true;
        if (options.saisieSeulement === true && c.calculee && !detaillee) continue;
        if (detaillee && avecFormule?.has(`${c.lettre}${r}`) === true) {
          formules.push({ table: schema.nom, ligne: r, entete: c.entete });
        }
        const cel: CellObject | undefined = donnees?.[r - 1]?.[c.index];
        let v: ValeurLue = null;
        if (cel !== undefined && cel !== null) {
          if (cel.t === 'e') {
            erreurs.push({
              table: schema.nom,
              ligne: r,
              entete: c.entete,
              code: cel.w ?? String(cel.v),
            });
          } else if (cel.t === 's') {
            const texte = String(cel.v ?? '');
            v = texte.trim() === '' ? null : texte;
          } else if (cel.t === 'n') {
            v = typeof cel.v === 'number' ? cel.v : null;
          } else if (cel.t === 'b') {
            v = typeof cel.v === 'boolean' ? cel.v : null;
          }
        }
        valeurs[c.entete] = v;
        if (v !== null) saisie = true;
      }
      if (!saisie && options.garderVides !== true) {
        lignesVides++;
        continue;
      }
      if (!saisie) lignesVides++;
      lignes.push({ ligne: r, valeurs });
    }
    tables.set(schema.nom, { schema, lignes, lignesVides });
  }
  return { tables, erreurs, formules };
}
