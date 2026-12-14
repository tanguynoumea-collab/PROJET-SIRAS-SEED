// Contrat des contrôles de réception (RECEP-03, RECEP-07). Aucune logique ici.
import type { Listes, ValeurCellule } from '../modele/types';

export const CHAMPS_SAISIE = [
  'numeroLot',
  'espece',
  'dateReception',
  'commune',
  'site',
  'client',
  'collecteur',
  'masseBrute',
  'masseBruteUnite',
  'masseTriee',
  'masseTrieeUnite',
  'nombreSacs',
  'remarques',
  'dateComptage',
  'grainesParGramme',
  'dateGermination',
  'tauxGermination',
  'lieuStockage',
] as const;
export type ChampSaisie = (typeof CHAMPS_SAISIE)[number];
export type ChampListe =
  'espece' | 'lieu' | 'client' | 'collecteur' | 'commune' | 'site' | 'lieuStockage';

export interface SaisieFiche {
  /** Texte courant, lu ou corrigé ; unités 'kg' | 'g'. */
  textes: Partial<Record<ChampSaisie, string>>;
  origineNumero: 'lu' | 'propose' | 'saisi';
  /** « Garder mon texte » (D-02). */
  horsListe: readonly ChampListe[];
}

export type Gravite = 'erreur' | 'avertissement' | 'info';

export interface Probleme {
  champ: ChampSaisie | 'fiche';
  gravite: Gravite;
  code: string;
  message: string;
  candidats?: readonly string[];
  action?: { libelle: string; valeur: string };
}

export interface ContexteControle {
  listes: Listes;
  numerosBase: readonly string[];
  numerosFile: readonly string[];
  aujourdhui: Date;
}

export interface ResultatControle {
  /** Clés = en-têtes ENTETES_STOCK des colonnes de saisie seulement. */
  valeurs: Readonly<Record<string, ValeurCellule>>;
  problemes: readonly Probleme[];
  /** pret = aucune 'erreur'. */
  pret: boolean;
  numeroLot: string | null;
  numeroPropose: string | null;
}
