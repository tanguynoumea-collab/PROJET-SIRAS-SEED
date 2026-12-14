// Ajout de lignes au classeur v2 : enveloppe mince du noyau d'écriture (operation.ts).
// Un seul zip régénéré par opération : une réception écrit son lot et ses tests ensemble ou rien.
import { ErreurEcriture } from './cellules';
import { appliquerOperation, type LigneAEcrire, type ResultatAjoutV2 } from './operation';

export type { LigneAEcrire, ResultatAjoutV2 } from './operation';

export async function ajouterLignes(
  bytes: Uint8Array,
  lignes: readonly LigneAEcrire[],
  options?: { apresEcriture?: (cheminFeuille: string, xml: string) => string },
): Promise<ResultatAjoutV2> {
  if (lignes.length === 0) {
    throw new ErreurEcriture('valeur_invalide', 'Aucune ligne à écrire.');
  }
  return appliquerOperation(bytes, { completions: [], ajouts: lignes }, options);
}
