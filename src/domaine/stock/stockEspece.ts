// Calculs d'une espèce, partagés par la synthèse et par la fiche espèce (D-14) : une seule fonction,
// pour que les deux écrans donnent toujours les mêmes nombres.
import type { SerieExcel } from '../modele/types';
import type { AttributsEspece } from '../modele/typesV2';
import { filtrerLots, type ContexteStock } from './filtreStock';
import { arrondir, arrondir3 } from './statut';
import type { LigneEspece, Plants, Visuel } from './syntheseTypes';
import type { LotCalcule, VueBase } from './vueLots';

/** Lots encore en stock, et leur regroupement par nom d'espèce normalisé. */
export interface EnStock {
  lots: readonly LotCalcule[];
  parEspece: ReadonlyMap<string, readonly LotCalcule[]>;
}

export function grouperEnStock(vue: VueBase, ctx: ContexteStock): EnStock {
  const lots = filtrerLots(vue.lots, { enStock: true }, ctx);
  const parEspece = new Map<string, LotCalcule[]>();
  for (const l of lots) {
    const groupe = parEspece.get(l.cleEspece);
    if (groupe) groupe.push(l);
    else parEspece.set(l.cleEspece, [l]);
  }
  return { lots, parEspece };
}

export const parNom = (a: string, b: string): number => a.localeCompare(b, 'fr');

export const visuelEspece = (espece: string, nombre: number): Visuel => ({
  filtre: { espece, enStock: true },
  nombre,
});

function calculerPlants(disponibles: readonly LotCalcule[]): Plants {
  let somme = 0;
  let calcules = 0;
  let plusAncienTest: SerieExcel | null = null;
  for (const l of disponibles) {
    const comptage = l.dernierComptage;
    const test = l.dernierTestGermination;
    if (l.restantG === null || comptage === null || test === null) continue;
    // Le taux de germination est une fraction de 0 à 1 (typesV2.ts).
    somme += l.restantG * comptage.valeur * test.valeur;
    calcules += 1;
    if (test.date !== null && (plusAncienTest === null || test.date < plusAncienTest))
      plusAncienTest = test.date;
  }
  if (calcules === 0) return { calculable: false, lotsDisponibles: disponibles.length };
  return {
    calculable: true,
    nombre: arrondir(somme, 0),
    lotsCalcules: calcules,
    lotsDisponibles: disponibles.length,
    plusAncienTest,
  };
}

function sommeG(
  lots: readonly LotCalcule[],
  masse: (l: LotCalcule) => number | null,
): number | null {
  if (lots.length === 0) return null;
  return arrondir3(lots.reduce((s, l) => s + (masse(l) ?? 0), 0));
}

export function ligneEspece(
  cle: string,
  a: AttributsEspece,
  lots: readonly LotCalcule[],
): LigneEspece {
  const disponibles = lots.filter((l) => l.famille === 'disponible');
  const aTrier = lots.filter((l) => l.famille === 'a_trier');
  return {
    cle,
    ligne: a.ligne,
    espece: a.espece,
    code: a.code,
    disponibles: disponibles.length,
    aTrier: aTrier.length,
    masseInconnue: lots.length - disponibles.length - aTrier.length,
    lots: lots.length,
    trieG: sommeG(disponibles, (l) => l.restantG),
    brutG: sommeG(aTrier, (l) =>
      l.lot.masseBruteG === null ? null : l.lot.masseBruteG - l.sortiBrutG,
    ),
    plants: calculerPlants(disponibles),
    visuel: visuelEspece(a.espece, lots.length),
  };
}

/** Par nombre de lots décroissant, puis nom. */
export const parLots = (
  a: Pick<LigneEspece, 'espece' | 'lots'>,
  b: Pick<LigneEspece, 'espece' | 'lots'>,
): number => b.lots - a.lots || parNom(a.espece, b.espece);

export interface MesureSeuil {
  trieG: number;
  seuilG: number;
  rapport: number;
  sous: boolean;
  /** Un lot à trier ou de masse inconnue peut encore changer le résultat. */
  aVerifier: boolean;
}

/** `lots` : les lots encore en stock de l'espèce. Comparaison stricte : au seuil, on n'est pas sous. */
export function mesurerSeuil(seuilG: number, lots: readonly LotCalcule[]): MesureSeuil {
  const disponibles = lots.filter((l) => l.famille === 'disponible');
  const trieG = sommeG(disponibles, (l) => l.restantG) ?? 0;
  return {
    trieG,
    seuilG,
    rapport: trieG / seuilG,
    sous: trieG < seuilG,
    aVerifier: lots.some((l) => l.famille === 'a_trier' || l.famille === 'masse_inconnue'),
  };
}
