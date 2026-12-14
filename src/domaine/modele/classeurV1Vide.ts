import type { Classeur, NomTable, SchemaTable } from './types';

function schemaVide(nom: NomTable): SchemaTable {
  return {
    nom,
    feuille: '',
    cheminFeuille: '',
    cheminTable: '',
    ref: '',
    premiereLigne: 2,
    derniereLigne: 1,
    colonnes: [],
  };
}

/**
 * Transition phase 6 (retiré en 06-14) : une base v2 n'a pas de modèle v1 ; premières lignes libres
 * nulles, donc toute écriture v1 est refusée (lignes épuisées) avant de toucher le fichier.
 */
export function classeurV1Vide(): Classeur {
  return {
    listes: {
      especes: [],
      sites: [],
      clients: [],
      collecteurs: [],
      lieuxStockage: [],
      destinations: [],
    },
    lots: [],
    sorties: [],
    schemas: { stock: schemaVide('TabStock'), sorties: schemaVide('TabSorties') },
    premiereLigneLibre: { stock: null, sorties: null },
  };
}
