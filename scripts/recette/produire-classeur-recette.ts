// Produit le classeur de recette (XLSX-05, porte 1) : la base préparée plus une ligne Stock et une
// ligne Sorties écrites par le noyau, et le fichier des valeurs attendues après recalcul Excel.
// Usage : npx tsx scripts/recette/produire-classeur-recette.ts
// Sortie : donnees/prepare/recette/Stock_recette_1.xlsx et attendu.json (hors git, D-14).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { dateUtcVersSerie } from '../../src/domaine/dates/serie';
import { proposerNumeroLot } from '../../src/domaine/lot/numeroLot';
import { ENTETES_SORTIES, ENTETES_STOCK } from '../../src/domaine/modele/colonnes';
import { ajouterLigne } from '../../src/domaine/xlsx/ajouterLigne';
import { lireClasseur } from '../../src/domaine/xlsx/lecture';

const BASE = 'donnees/prepare/Stock_graines_base_v1.xlsx';
const SORTIE = 'donnees/prepare/recette/Stock_recette_1.xlsx';
const ATTENDU = 'donnees/prepare/recette/attendu.json';

async function principal(): Promise<void> {
  const base = new Uint8Array(readFileSync(BASE));
  const { lots, sorties, listes } = await lireClasseur(base);

  const dateRecette = dateUtcVersSerie(new Date(Date.UTC(2026, 11, 4)));
  const numero = proposerNumeroLot(
    dateRecette,
    lots.map((l) => l.numeroLot),
  );
  const espece = listes.especes[0];
  const site = listes.sites[0];
  const client = listes.clients[0];
  const collecteur = listes.collecteurs[0];
  const destination = listes.destinations[0];
  if (
    espece === undefined ||
    espece.code === null ||
    site === undefined ||
    client === undefined ||
    collecteur === undefined ||
    destination === undefined
  ) {
    throw new Error('Listes incomplètes : impossible de produire le classeur de recette.');
  }

  const stock = await ajouterLigne(base, 'TabStock', {
    [ENTETES_STOCK.numeroLot]: { type: 'texte', valeur: numero },
    [ENTETES_STOCK.espece]: { type: 'texte', valeur: espece.nomLatin },
    [ENTETES_STOCK.dateReception]: { type: 'date', serie: dateRecette },
    [ENTETES_STOCK.lieuCollecte]: { type: 'texte', valeur: site },
    [ENTETES_STOCK.client]: { type: 'texte', valeur: client },
    [ENTETES_STOCK.collecteur]: { type: 'texte', valeur: collecteur },
    [ENTETES_STOCK.masseBrute]: { type: 'nombre', valeur: 1250 },
    [ENTETES_STOCK.masseTriee]: { type: 'nombre', valeur: 1000 },
    [ENTETES_STOCK.grainesParGramme]: { type: 'nombre', valeur: 12 },
    [ENTETES_STOCK.remarques]: { type: 'texte', valeur: 'LIGNE DE RECETTE : à supprimer' },
  });
  const sortie = await ajouterLigne(stock.bytes, 'TabSorties', {
    [ENTETES_SORTIES.numeroLot]: { type: 'texte', valeur: numero },
    [ENTETES_SORTIES.dateSortie]: { type: 'date', serie: dateRecette },
    [ENTETES_SORTIES.poidsFourni]: { type: 'nombre', valeur: 250 },
    [ENTETES_SORTIES.destination]: { type: 'texte', valeur: destination },
    [ENTETES_SORTIES.remarques]: { type: 'texte', valeur: 'Sortie de recette' },
  });

  mkdirSync(dirname(SORTIE), { recursive: true });
  writeFileSync(SORTIE, sortie.bytes);

  const attendu = {
    ligneStock: stock.ligne,
    ligneSortie: sortie.ligne,
    numeroLot: numero,
    codeEspece: espece.code,
    identifiant: `${espece.code}-${numero}`,
    K: 750,
    Q: 9000,
    R_motif: '^1 sortie\\(s\\) - 250[.,]00 g au total',
    F: 'OK',
    lotsReference: lots.length,
    sortiesReference: sorties.length,
  };
  writeFileSync(ATTENDU, JSON.stringify(attendu, null, 2) + '\n', 'utf8');
  console.log(`Classeur de recette écrit : ${SORTIE}`);
  console.log(JSON.stringify(attendu));
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
