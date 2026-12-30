// Vue pure de la fiche d'une espèce (D-14, D-16). Les nombres viennent des fonctions du tableau de
// bord (stockEspece.ts) : aucun calcul n'est refait ici. Rien ne dépend du jour.
import type { AttributsEspece } from '../modele/typesV2';
import { normaliserTexte } from '../recherche/normaliser';
import { creerContexteStock, estEnStock } from '../stock/filtreStock';
import { ligneEspece, mesurerSeuil, type MesureSeuil } from '../stock/stockEspece';
import type { LigneEspece, StockParEspece } from '../stock/syntheseTypes';
import type { LotCalcule, VueBase } from '../stock/vueLots';
import { estRenseignee } from './attributs';

export interface FicheEspece {
  attributs: AttributsEspece;
  stock: LigneEspece;
  /** null : pas de seuil valide. */
  seuil: MesureSeuil | null;
  /** Encore en stock, dans l'ordre de l'écran Stock. */
  lots: readonly LotCalcule[];
  /** Tous statuts : distingue « aucun lot de cette espèce » de « plus aucun lot en stock ». */
  lotsTous: number;
}

/** Première ligne de TabEspeces par nom normalisé, la même que celle de la synthèse. */
const parCle = (attributs: readonly AttributsEspece[]): ReadonlyMap<string, AttributsEspece> =>
  creerContexteStock(attributs, 0).especes; // Le jour ne sert pas au regroupement par nom.

/** Clé et attributs de l'espèce écrite à cette ligne ; un nom répété renvoie à sa première ligne. */
function especeDeLigne(
  attributs: readonly AttributsEspece[],
  ligne: number,
): { cle: string; attributs: AttributsEspece } | null {
  const ecrite = attributs.find((a) => a.ligne === ligne);
  if (!ecrite) return null;
  const cle = normaliserTexte(ecrite.espece);
  const premiere = parCle(attributs).get(cle);
  return premiere ? { cle, attributs: premiere } : null;
}

/** null : ligne inconnue de la liste des espèces. */
export function construireFicheEspece(
  vue: VueBase,
  attributs: readonly AttributsEspece[],
  ligne: number,
): FicheEspece | null {
  const espece = especeDeLigne(attributs, ligne);
  if (!espece) return null;
  const tous = vue.lots.filter((l) => l.cleEspece === espece.cle);
  const lots = tous.filter(estEnStock);
  const { seuilMinimal } = espece.attributs;
  return {
    attributs: espece.attributs,
    stock: ligneEspece(espece.cle, espece.attributs, lots),
    seuil: seuilMinimal.etat === 'renseigne' ? mesurerSeuil(seuilMinimal.valeur, lots) : null,
    lots,
    lotsTous: tous.length,
  };
}

/** Même règle que le compteur « Fiches espèce renseignées » : `estRenseignee` (D-18). */
export function suivanteARenseigner(
  stock: StockParEspece,
  attributs: readonly AttributsEspece[],
  ligneCourante: number,
): number | null {
  const courante = especeDeLigne(attributs, ligneCourante)?.attributs.ligne ?? ligneCourante;
  const ordre = [...stock.avecDisponible, ...stock.sansDisponible].map((l) => l.ligne);
  // Courante sans lot en stock : indexOf vaut -1, on part donc du début.
  const debut = ordre.indexOf(courante) + 1;
  const renseignees = new Set(attributs.filter(estRenseignee).map((a) => a.ligne));
  const suivante = [...ordre.slice(debut), ...ordre.slice(0, debut)].find(
    (l) => l !== courante && !renseignees.has(l),
  );
  return suivante ?? null;
}

/** Ligne de TabEspeces de l'espèce d'un lot ; null si elle n'est pas dans la liste (D-19). */
export function ligneEspeceDuLot(
  attributs: readonly AttributsEspece[],
  cleEspece: string,
): number | null {
  return parCle(attributs).get(cleEspece)?.ligne ?? null;
}
