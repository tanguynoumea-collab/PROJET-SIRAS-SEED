// Base fictive de la parité de la synthèse (D-14) : mini-v2, espèces réécrites, lots en plus.
// Toutes les données sont inventées. Jamais importé par src/.
import type { ValeurCellule } from '../../src/domaine/modele/types';
import { ajouterLignes, type LigneAEcrire } from '../../src/domaine/xlsx/ajouterLignes';
import { avecEspeces, type EspeceFictive } from './attributsV2';
import { octetsMiniV2 } from './baseV2';

/** Le 04/12/2026. */
export const AUJOURDHUI_SYNTHESE = 46360;

const ALPHA = 'Genre-test alpha';
const BETA = 'Genre-test beta';
const MONTANUM = 'Exemplum montanum';
const SILVA = 'Silva specimen';
const ABSENS = 'Herba absens';

const ESPECES: readonly EspeceFictive[] = [
  {
    code: 'GTA',
    espece: ALPHA,
    attributs: { famille: 'Famille fictive', dureeConservation: 12, seuilMinimal: 5000 },
  },
  { code: 'GTB', espece: BETA, attributs: { dureeConservation: 60, seuilMinimal: 20 } },
  { code: 'EMO', espece: MONTANUM, attributs: { dureeConservation: 6, seuilMinimal: 'beaucoup' } },
  { code: 'SSP', espece: SILVA, attributs: { dureeConservation: 'deux ans', seuilMinimal: 900 } },
  { code: 'HAB', espece: ABSENS, attributs: { dureeConservation: 24, seuilMinimal: 50 } },
];

const texte = (valeur: string): ValeurCellule => ({ type: 'texte', valeur });
const nombre = (valeur: number): ValeurCellule => ({ type: 'nombre', valeur });
const date = (serie: number): ValeurCellule => ({ type: 'date', serie });

interface Lot {
  espece: string;
  recu?: number;
  brute?: number;
  triee?: number;
  cloture?: string;
}

// Rang dans la liste = numéro de l'identifiant (TST-261201, ...).
const LOTS: readonly Lot[] = [
  { espece: ALPHA, recu: 44000, triee: 120.5 }, // 01
  { espece: ALPHA, recu: 45000, triee: 80.25 }, // 02
  { espece: 'GENRE-TEST  ALPHA', recu: 45995, triee: 40 }, // 03 : casse et espaces différents
  { espece: ALPHA, recu: 45900, brute: 300 }, // 04 : à trier
  { espece: ALPHA }, // 05 : masse inconnue, sans date
  { espece: ALPHA, recu: 44000, triee: 10 }, // 06 : épuisé
  { espece: ALPHA, recu: 44000, triee: 55, cloture: 'Éliminé' }, // 07
  { espece: BETA, recu: 43000, triee: 7.5 }, // 08
  { espece: BETA, recu: 46000, triee: 500 }, // 09
  { espece: MONTANUM, recu: 46175, triee: 33.333 }, // 10 : six mois pile ou presque
  { espece: MONTANUM, recu: 46177, triee: 12 }, // 11
  { espece: MONTANUM, recu: 46500, triee: 9 }, // 12 : réception future
  { espece: SILVA, recu: 42000, triee: 250 }, // 13 : durée illisible
  { espece: SILVA, recu: 45500, brute: 80 }, // 14
  { espece: 'Ignota fictiva', recu: 45000, triee: 15 }, // 15 : hors liste
  { espece: 'Ignota fictiva', recu: 45000, triee: 4, cloture: 'Introuvable' }, // 16
  { espece: BETA, recu: 44000, triee: 3 }, // 17
  { espece: ALPHA, recu: 45000, triee: 60 }, // 18 : même réception que 02, même rapport
];

const identifiant = (rang: number): string => `TST-2612${String(rang).padStart(2, '0')}`;

function ligneStock(lot: Lot, i: number): LigneAEcrire {
  const valeurs: Record<string, ValeurCellule> = {
    Identifiant: texte(identifiant(i + 1)),
    'Numéro de lot': texte(identifiant(i + 1).slice(4)),
    Espèce: texte(lot.espece),
  };
  if (lot.recu !== undefined) valeurs['Date de réception'] = date(lot.recu);
  if (lot.brute !== undefined) valeurs['Masse brute (g)'] = nombre(lot.brute);
  if (lot.triee !== undefined) valeurs['Masse triée (g)'] = nombre(lot.triee);
  if (lot.cloture !== undefined) valeurs['Clôture'] = texte(lot.cloture);
  return { table: 'TabStock', valeurs };
}

function mouvement(id: string, porteSur: 'trié' | 'brut', masse: number): LigneAEcrire {
  return {
    table: 'TabMouvements',
    valeurs: {
      Identifiant: texte(id),
      Date: date(46100),
      'Type de mouvement': texte('sortie chantier'),
      'Porte sur': texte(porteSur),
      'Masse (g)': nombre(masse),
    },
  };
}

function test(
  rang: number,
  type: 'comptage' | 'germination',
  mesure: number,
  jour?: number,
): LigneAEcrire {
  const valeurs: Record<string, ValeurCellule> = {
    Identifiant: texte(identifiant(rang)),
    Type: texte(type),
    [type === 'comptage' ? 'Graines par gramme' : 'Taux de germination']: nombre(mesure),
  };
  if (jour !== undefined) valeurs['Date'] = date(jour);
  return { table: 'TabTests', valeurs };
}

const MOUVEMENTS: readonly LigneAEcrire[] = [
  mouvement(identifiant(1), 'trié', 20.1),
  mouvement(identifiant(1).toLowerCase(), 'trié', 0.4),
  mouvement(identifiant(4), 'brut', 45.5),
  mouvement(identifiant(6), 'trié', 10),
  mouvement(identifiant(9), 'trié', 0.001),
  mouvement(identifiant(14), 'brut', 5),
];

const TESTS: readonly LigneAEcrire[] = [
  test(1, 'comptage', 100, 46000),
  test(1, 'germination', 0.8, 45000), // ancien
  test(1, 'germination', 0.7, 44500),
  test(2, 'comptage', 37.3, 46200),
  test(2, 'germination', 0.55, 45995), // douze mois pile : récent
  test(3, 'comptage', 12, 46200),
  test(3, 'germination', 0, 46300), // taux nul : 0 plant, pas « non calculable »
  test(8, 'germination', 0.9), // sans date
  test(8, 'comptage', 250),
  test(9, 'comptage', 8, 46300),
  test(10, 'comptage', 41, 46300),
  test(10, 'germination', 0.33, 45994), // ancien d'un jour
  test(13, 'germination', 0.62, 46300),
];

export async function baseSyntheseV2(
  options: { sansAttributs?: boolean } = {},
): Promise<Uint8Array> {
  const especes =
    options.sansAttributs === true
      ? ESPECES.map(({ code, espece }) => ({ code, espece }))
      : ESPECES;
  const octets = await avecEspeces(octetsMiniV2(), especes);
  const r = await ajouterLignes(octets, [...LOTS.map(ligneStock), ...MOUVEMENTS, ...TESTS]);
  return r.bytes;
}
