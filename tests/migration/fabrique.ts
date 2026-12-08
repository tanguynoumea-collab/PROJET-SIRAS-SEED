// Classeur v1 synthétique : valeurs fictives, une ligne par cas de l'audit (aucune donnée réelle).
import { chargerDecisions, type Decisions } from '../../src/domaine/migration/decisions';
import type { Classeur, Lot, SchemaTable, Sortie } from '../../src/domaine/modele/types';

const schema = (nom: 'TabStock' | 'TabSorties', feuille: string): SchemaTable => ({
  nom,
  feuille,
  cheminFeuille: `xl/worksheets/${feuille}.xml`,
  cheminTable: `xl/tables/${nom}.xml`,
  ref: 'A1:A2',
  premiereLigne: 2,
  derniereLigne: 2,
  colonnes: [],
});

const ORIGINE_120 = "Masse triée d'origine (fiche de réception) : 120 g";

function lot(ligne: number, numeroLot: string, extra: Partial<Lot>): Lot {
  return {
    ligne,
    numeroLot,
    espece: 'Genre-test alpha',
    dateReception: 46000,
    lieuCollecte: null,
    client: null,
    collecteur: 'Collecteur Test 1',
    masseBruteG: null,
    masseTrieeG: null,
    dateComptage: null,
    grainesParGramme: null,
    dateGermination: null,
    tauxGermination: null,
    remarques: null,
    ...extra,
  };
}

function sortie(ligne: number, numeroLot: string, extra: Partial<Sortie>): Sortie {
  return {
    ligne,
    numeroLot,
    dateSortie: 46100,
    poidsFourniG: 10,
    destination: null,
    remarques: null,
    ...extra,
  };
}

export function classeurV1Synthetique(): Classeur {
  const lots: Lot[] = [
    // zero_avec_origine, sacs, lieu à parenthèses, client scindé, comptage et test dans les colonnes
    lot(2, '260101', {
      masseBruteG: 200,
      masseTrieeG: 0,
      lieuCollecte: 'Commune Test 1 (Site Test A)',
      client: 'Client Test X/Programme Test Y',
      dateComptage: 46010,
      grainesParGramme: 14,
      remarques: `${ORIGINE_120} ; 3 sacs ; belle récolte`,
    }),
    // entamé, doublon d'identifiant avec la ligne 4
    lot(3, '260102', { masseTrieeG: 40, remarques: ORIGINE_120, lieuCollecte: 'Commune Test 2' }),
    // origine inférieure à la masse actuelle
    lot(4, '260102', { masseTrieeG: 130, remarques: ORIGINE_120 }),
    // origine égale
    lot(5, '260103', { masseTrieeG: 120, remarques: ORIGINE_120 }),
    // sans origine
    lot(6, '260104', { espece: 'Genre-test beta', masseTrieeG: 50 }),
    // zéro sans origine, clôture lue
    lot(7, '260105', { espece: 'Genre-test beta', masseTrieeG: 0, remarques: 'entièrement semé' }),
    // zéro sans origine ni clôture, masse brute connue
    lot(8, '260106', { espece: 'Genre-test beta', masseTrieeG: 0, masseBruteG: 30 }),
    // vide avec origine dans la remarque
    lot(9, '260107', { espece: 'Genre-test beta', remarques: "Masse triée d'origine : 80 g" }),
    // vide sans origine
    lot(10, '260108', { espece: 'Genre-test beta' }),
    // masse négative
    lot(11, '260109', { masseTrieeG: -3 }),
    // éliminé
    lot(12, '260110', { masseTrieeG: 10, remarques: 'Éliminé (graines parasitées)' }),
    // fusionné vers un lot connu
    lot(13, '260111', { masseTrieeG: 5, remarques: 'fusionné avec le lot 260101' }),
    // fusionné vers un lot inconnu
    lot(14, '260112', { masseTrieeG: 5, remarques: 'fusionné avec le lot 999999' }),
    // deux clôtures
    lot(15, '260113', { masseTrieeG: 5, remarques: 'Introuvable ; entièrement semé' }),
    // alerte
    lot(16, '260114', { masseTrieeG: 5, remarques: 'ATTENTION : vérifier le lot.' }),
    // numéro corrigé et hors format
    lot(17, '250101 bis', { espece: 'Genre-test beta', masseTrieeG: 5 }),
    lot(18, 'XYZ', { espece: 'Espèce inconnue test', masseTrieeG: 5 }),
    // espèce sans code
    lot(19, '260115', { espece: 'Genre-test gamma', masseTrieeG: 5 }),
    // tests, lieu de stockage et ancien numéro dans la remarque
    lot(20, '260116', {
      masseTrieeG: 25,
      remarques:
        'Test de germination du 10/03/2026 : 85 % ; stocké en Chambre test ; ancien n° AB-12 ; ok',
    }),
    // comptage sans date, germination à 0 %
    lot(21, '260118', {
      masseTrieeG: 25,
      grainesParGramme: 12,
      dateGermination: 46010,
      tauxGermination: 0,
    }),
    // numéro porté par deux lots d'espèces différentes (sortie ambiguë)
    lot(22, '260117', { masseTrieeG: 60 }),
    lot(23, '260117', { espece: 'Genre-test beta', masseTrieeG: 60 }),
  ];
  const sorties: Sortie[] = [
    sortie(2, '260101', { destination: 'Vente marché test', poidsFourniG: 10 }),
    sortie(3, '260103', { destination: 'Semis pépinière test', poidsFourniG: 5 }),
    sortie(4, '260104', { destination: 'Correction de stock', poidsFourniG: 2 }),
    sortie(5, '260105', { destination: 'Chantier test 1', poidsFourniG: 1 }),
    sortie(6, '999000', { destination: 'Chantier test 1', poidsFourniG: 4 }),
    sortie(7, '260117', { destination: 'Chantier test 1', poidsFourniG: 8 }),
    sortie(8, '260101', {
      destination: 'Chantier test 1',
      poidsFourniG: -5,
      remarques: 'Annule la sortie du 01/02/2026',
    }),
  ];
  return {
    listes: {
      especes: [
        { nomLatin: 'Genre-test alpha', code: 'GTA' },
        { nomLatin: 'Genre-test beta', code: 'GTB' },
        { nomLatin: 'Genre-test gamma', code: null },
      ],
      sites: ['Commune Test 1 (Site Test A)', 'Commune Test 2'],
      clients: ['Client Test X'],
      collecteurs: ['Collecteur Test 1'],
      lieuxStockage: ['Chambre test'],
      destinations: ['Vente marché test', 'Semis pépinière test', 'Chantier test 1'],
    },
    lots,
    sorties,
    schemas: { stock: schema('TabStock', 'Stock'), sorties: schema('TabSorties', 'Sorties') },
    premiereLigneLibre: { stock: 25, sorties: 9 },
  };
}

/** Fichier de décisions vide, date d'inventaire 2026-10-15. */
export function decisionsSynthetiques(): Decisions {
  return chargerDecisions(JSON.stringify({ version: 1, dateInventaire: '2026-10-15' }));
}
