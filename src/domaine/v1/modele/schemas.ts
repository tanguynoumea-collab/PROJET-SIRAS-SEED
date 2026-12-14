// FORMAT 1 : lu seulement par les scripts de migration.
// Validation zod de tout ce que la lecture du classeur produit (règle projet : toute donnée entrante est validée).
import { z } from 'zod';
import type { Classeur, Listes, Lot, SchemaTable, Sortie } from '../../modele/types';

const texteOuNull = z.string().nullable();
const nombreOuNull = z.number().finite().nullable();
const ligneExcel = z.number().int().positive();

export const schemaLot: z.ZodType<Lot> = z.object({
  ligne: ligneExcel,
  numeroLot: z.string().min(1),
  espece: texteOuNull,
  dateReception: nombreOuNull,
  lieuCollecte: texteOuNull,
  client: texteOuNull,
  collecteur: texteOuNull,
  masseBruteG: nombreOuNull,
  masseTrieeG: nombreOuNull,
  dateComptage: nombreOuNull,
  grainesParGramme: nombreOuNull,
  dateGermination: nombreOuNull,
  tauxGermination: nombreOuNull,
  remarques: texteOuNull,
});

export const schemaSortie: z.ZodType<Sortie> = z.object({
  ligne: ligneExcel,
  numeroLot: z.string().min(1),
  dateSortie: nombreOuNull,
  poidsFourniG: nombreOuNull,
  destination: texteOuNull,
  remarques: texteOuNull,
});

export const schemaListes: z.ZodType<Listes> = z.object({
  especes: z.array(z.object({ nomLatin: z.string().min(1), code: texteOuNull })),
  sites: z.array(z.string()),
  clients: z.array(z.string()),
  collecteurs: z.array(z.string()),
  lieuxStockage: z.array(z.string()),
  destinations: z.array(z.string()),
});

export const schemaTable: z.ZodType<SchemaTable> = z.object({
  nom: z.enum(['TabStock', 'TabSorties']),
  feuille: z.string().min(1),
  cheminFeuille: z.string().min(1),
  cheminTable: z.string().min(1),
  ref: z.string().min(1),
  premiereLigne: ligneExcel,
  derniereLigne: ligneExcel,
  colonnes: z.array(z.object({ nom: z.string(), lettre: z.string().min(1), formule: z.boolean() })),
});

export const schemaClasseur: z.ZodType<Classeur> = z.object({
  listes: schemaListes,
  lots: z.array(schemaLot),
  sorties: z.array(schemaSortie),
  schemas: z.object({ stock: schemaTable, sorties: schemaTable }),
  premiereLigneLibre: z.object({
    stock: ligneExcel.nullable(),
    sorties: ligneExcel.nullable(),
  }),
});
