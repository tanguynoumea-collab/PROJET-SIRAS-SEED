// Fabriques de bases v2 pour les tests (données fictives, aucun contenu réel).
import { readFileSync } from 'node:fs';
import { signerClasseur } from '../../src/domaine/base/signature';
import type { ValeurCellule } from '../../src/domaine/modele/types';
import { ajouterLignes } from '../../src/domaine/xlsx/ajouterLignes';
import { CHEMIN_MINI_V2 } from './chemins';

export function octetsMiniV2(): Uint8Array {
  return new Uint8Array(readFileSync(CHEMIN_MINI_V2));
}

export function valeursLotFictif(n: number): Record<string, ValeurCellule> {
  return {
    Identifiant: { type: 'texte', valeur: `TST-26530${n}` },
    'Numéro de lot': { type: 'texte', valeur: `26530${n}` },
    Espèce: { type: 'texte', valeur: 'Exemplum montanum' },
    'Date de réception': { type: 'date', serie: 46360 },
    'Masse brute (g)': { type: 'nombre', valeur: 1250 },
    'Masse triée (g)': { type: 'nombre', valeur: 177.11 },
  };
}

/** La fixture mini-v2 avec un lot fictif de plus (numéro n). */
export async function miniV2AvecLot(n = 1): Promise<Uint8Array> {
  const r = await ajouterLignes(octetsMiniV2(), [
    { table: 'TabStock', valeurs: valeursLotFictif(n) },
  ]);
  return r.bytes;
}

/** Octets v2 signés (par défaut la fixture mini-v2). */
export async function miniV2Signee(octets: Uint8Array = octetsMiniV2()): Promise<Uint8Array> {
  return signerClasseur(octets, '2026-12-14T00:00:00.000Z');
}
