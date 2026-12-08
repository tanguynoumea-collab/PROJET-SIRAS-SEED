// Tests de comptage et de germination d'un lot : colonnes v1 puis remarques (GERM-01).
import type { Lot } from '../modele/types';
import type { Fragment } from './remarques';
import { ligneVide, poser, type AnomalieV2, type LigneTable } from './types';

const SOURCE_COLONNES = 'colonnes v1';
const SOURCE_REMARQUE = 'remarque v1';

function ligne(
  identifiant: string,
  type: 'comptage' | 'germination',
  date: number | null,
  mesure: number,
  source: string,
): LigneTable {
  const l = ligneVide('TabTests');
  poser(l, 'TabTests', 'identifiant', identifiant);
  poser(l, 'TabTests', 'date', date);
  poser(l, 'TabTests', 'type', type);
  poser(l, 'TabTests', type === 'comptage' ? 'grainesParGramme' : 'tauxGermination', mesure);
  poser(l, 'TabTests', 'source', source);
  return l;
}

export function testsDuLot(
  lot: Lot,
  identifiant: string,
  fragments: readonly Fragment[],
): { lignes: LigneTable[]; anomalies: AnomalieV2[] } {
  const lignes: LigneTable[] = [];
  const anomalies: AnomalieV2[] = [];
  const sansDate = (valeur: number, source: string): void => {
    anomalies.push({
      categorie: 'test_sans_date',
      feuilleV1: 'Stock',
      ligneV1: lot.ligne,
      identifiant,
      numeroLot: lot.numeroLot,
      valeurEnCause: String(valeur),
      detail: `Test sans date (${source}) : ligne gardée avec une date vide.`,
      tranchee: false,
    });
  };
  if (lot.grainesParGramme !== null) {
    lignes.push(
      ligne(identifiant, 'comptage', lot.dateComptage, lot.grainesParGramme, SOURCE_COLONNES),
    );
    if (lot.dateComptage === null) sansDate(lot.grainesParGramme, SOURCE_COLONNES);
  }
  if (lot.tauxGermination !== null) {
    lignes.push(
      ligne(identifiant, 'germination', lot.dateGermination, lot.tauxGermination, SOURCE_COLONNES),
    );
    if (lot.dateGermination === null) sansDate(lot.tauxGermination, SOURCE_COLONNES);
  }
  for (const f of fragments) {
    if (f.valeur.type === 'test') {
      lignes.push(
        ligne(identifiant, 'germination', f.valeur.date, f.valeur.tauxFraction, SOURCE_REMARQUE),
      );
      if (f.valeur.date === null) sansDate(f.valeur.tauxFraction, SOURCE_REMARQUE);
    } else if (f.valeur.type === 'comptage') {
      lignes.push(
        ligne(identifiant, 'comptage', f.valeur.date, f.valeur.grainesParGramme, SOURCE_REMARQUE),
      );
      if (f.valeur.date === null) sansDate(f.valeur.grainesParGramme, SOURCE_REMARQUE);
    }
  }
  return { lignes, anomalies };
}
