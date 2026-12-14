// Validation zod de ce que la lecture du format 2 produit (règle projet : toute donnée entrante est validée).
import { z } from 'zod';

const texteOuNull = z.string().nullable();
const nombreOuNull = z.number().finite().nullable();
const ligneExcel = z.number().int().positive();

export const schemaLotV2 = z.strictObject({
  ligne: ligneExcel,
  identifiant: z.string().min(1),
  numeroLot: texteOuNull,
  espece: texteOuNull,
  dateReception: nombreOuNull,
  commune: texteOuNull,
  site: texteOuNull,
  client: texteOuNull,
  secondClient: texteOuNull,
  collecteur: texteOuNull,
  masseBruteG: nombreOuNull,
  masseTrieeG: nombreOuNull,
  dateTri: nombreOuNull,
  nombreSacs: nombreOuNull,
  lieuStockage: texteOuNull,
  ancienNumero: texteOuNull,
  cloture: texteOuNull,
  motifCloture: texteOuNull,
  fusionneDans: texteOuNull,
  dateCloture: nombreOuNull,
  clotureAnnulee: nombreOuNull,
  remarques: texteOuNull,
});

export const schemaMouvementV2 = z.strictObject({
  ligne: ligneExcel,
  identifiant: texteOuNull,
  date: nombreOuNull,
  typeMouvement: texteOuNull,
  porteSur: texteOuNull,
  masseG: nombreOuNull,
  destination: texteOuNull,
  remarques: texteOuNull,
  numeroLotV1: texteOuNull,
});

export const schemaTestV2 = z.strictObject({
  ligne: ligneExcel,
  identifiant: texteOuNull,
  date: nombreOuNull,
  type: texteOuNull,
  grainesParGramme: nombreOuNull,
  tauxGermination: nombreOuNull,
  source: texteOuNull,
  remarques: texteOuNull,
});
