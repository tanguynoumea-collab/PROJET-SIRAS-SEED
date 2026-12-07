// Fixtures partagées des tests de l'écran Stock (jamais importé par le code de l'app).
import { indexerLots } from '../../domaine/recherche/indexer';
import type { Classeur, Lot, Sortie } from '../../domaine/modele/types';
import type { EtatBase } from '../../store/baseStore';

export function lot(ligne: number, extra: Partial<Lot> = {}): Lot {
  return {
    ligne,
    numeroLot: String(250000 + ligne),
    espece: 'Agathis ovata',
    dateReception: 43800 + ligne,
    lieuCollecte: 'Voh',
    client: null,
    collecteur: null,
    masseBruteG: 100,
    masseTrieeG: 50,
    dateComptage: null,
    grainesParGramme: null,
    dateGermination: null,
    tauxGermination: null,
    remarques: null,
    ...extra,
  };
}

export function pret(lots: Lot[], sorties: Sortie[] = []): EtatBase {
  const classeur = {
    lots,
    sorties,
    listes: { especes: [], sites: [], clients: [], collecteurs: [], destinations: [] },
  } as unknown as Classeur;
  return {
    statut: 'pret',
    base: { repli: false, classeur },
    index: indexerLots(classeur),
    anomalies: new Map(),
    bienvenue: false,
  } as unknown as EtatBase;
}
