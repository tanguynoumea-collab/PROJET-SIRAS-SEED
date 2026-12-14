// FORMAT 1 : lu seulement par les scripts de migration.
// En-têtes exacts du classeur et colonnes figées (D-07).
// Lecture par nom d'en-tête, jamais par lettre : certains noms contiennent un saut de ligne.

export const ENTETES_STOCK = {
  codeEspece: 'Code espèce',
  numeroLot: 'Numéro de lot',
  identifiant: 'Identifiant complet',
  espece: 'Espèce',
  dateReception: 'Date de réception',
  lieuCollecte: 'Lieu de collecte',
  client: 'Client',
  collecteur: 'Collecteur',
  masseBrute: 'Masse brute (g)',
  masseTriee: 'Masse triée (g)',
  masseRestante: 'Masse triée restante\n (g)',
  dateComptage: 'Date de comptage',
  grainesParGramme: 'Nb de graines/g',
  dateGermination: 'Date de mise en germination',
  tauxGermination: 'Taux de germination (%)',
  remarques: 'Remarques',
  grainesDisponibles: 'Nb graines disponibles',
  pepiniereVentes: 'Pépinière / Ventes',
} as const;

export const ENTETES_SORTIES = {
  numeroLot: 'Numéro de lot',
  dateSortie: 'Date de sortie',
  poidsFourni: 'Poids fourni (g)',
  destination: 'Destination / Chantier',
  remarques: 'Remarques',
  verification: 'Vérification stock',
  colonne1: 'Colonne1',
} as const;

export const ENTETES_LISTES = {
  especes: 'Espèces (Genre / espèce)',
  codes: 'Code espèce (sigle SIRAS)',
  sites: 'Communes / sites de collecte',
  clients: 'Clients',
  collecteurs: 'Collecteurs',
  lieuxStockage: 'Lieux de stockage',
  destinations: 'Chantiers / destinations',
} as const;

/** Colonnes à formule du Stock : l'app n'y écrit jamais. */
export const COLONNES_FORMULE_STOCK = ['A', 'C', 'K', 'Q', 'R'] as const;
/** Colonnes à formule de Sorties. */
export const COLONNES_FORMULE_SORTIES = ['F'] as const;
/** Colonnes de saisie du Stock. */
export const COLONNES_SAISIE_STOCK = [
  'B',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'L',
  'M',
  'N',
  'O',
  'P',
] as const;
/** Colonnes de saisie de Sorties (G « Colonne1 » n'est ni saisie ni formule). */
export const COLONNES_SAISIE_SORTIES = ['A', 'B', 'C', 'D', 'E'] as const;
