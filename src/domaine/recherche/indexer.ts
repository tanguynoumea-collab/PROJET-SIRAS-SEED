import type { Classeur, Sortie } from '../modele/types';
import { serieVersDateUtc } from '../dates/serie';
import { analyserNumeroLot } from '../lot/numeroLot';
import {
  calculerStock,
  indexerSortiesParLot,
  libelleStock,
  type StatutStock,
} from '../stock/stock';
import { normaliserTexte } from './normaliser';

export interface LigneLot {
  ligne: number;
  numeroLot: string;
  /** '264903' -> '26 49 03', sinon le numéro tel quel. */
  numeroGroupe: string;
  espece: string | null;
  code: string | null;
  site: string | null;
  client: string | null;
  collecteur: string | null;
  dateReception: number | null;
  annees: ReadonlySet<number>;
  haystack: string;
  statut: StatutStock;
  libelleStock: string;
  numeroEnDouble: boolean;
}

export interface IndexLots {
  /** Triées : date de réception décroissante (sans date en dernier), puis numéro décroissant. */
  lignes: readonly LigneLot[];
  parLigne: ReadonlyMap<number, LigneLot>;
  sortiesParNumero: ReadonlyMap<string, Sortie[]>;
  occurrencesNumero: ReadonlyMap<string, number>;
}

export function indexerLots(classeur: Classeur): IndexLots {
  const codes = new Map<string, string>();
  for (const e of classeur.listes.especes) {
    if (e.code != null) codes.set(normaliserTexte(e.nomLatin), e.code);
  }
  const sortiesParNumero = indexerSortiesParLot(classeur.sorties);
  const occurrencesNumero = new Map<string, number>();
  for (const l of classeur.lots) {
    occurrencesNumero.set(l.numeroLot, (occurrencesNumero.get(l.numeroLot) ?? 0) + 1);
  }
  const lignes: LigneLot[] = classeur.lots.map((l) => {
    const statut = calculerStock(l, sortiesParNumero.get(l.numeroLot) ?? []);
    const code = l.espece != null ? (codes.get(normaliserTexte(l.espece)) ?? null) : null;
    const annees = new Set<number>();
    if (l.dateReception != null) annees.add(serieVersDateUtc(l.dateReception).getUTCFullYear());
    const analyse = analyserNumeroLot(l.numeroLot);
    if (analyse) annees.add(2000 + analyse.aa);
    return {
      ligne: l.ligne,
      numeroLot: l.numeroLot,
      numeroGroupe: /^[0-9]{6}$/.test(l.numeroLot)
        ? `${l.numeroLot.slice(0, 2)} ${l.numeroLot.slice(2, 4)} ${l.numeroLot.slice(4, 6)}`
        : l.numeroLot,
      espece: l.espece,
      code,
      site: l.lieuCollecte,
      client: l.client,
      collecteur: l.collecteur,
      dateReception: l.dateReception,
      annees,
      haystack: normaliserTexte(
        [l.numeroLot, l.espece, code, l.lieuCollecte, l.client, l.collecteur]
          .filter((x): x is string => x != null && x !== '')
          .join(' '),
      ),
      statut,
      libelleStock: libelleStock(statut),
      numeroEnDouble: (occurrencesNumero.get(l.numeroLot) ?? 0) > 1,
    };
  });
  lignes.sort((a, b) => {
    if (a.dateReception !== b.dateReception) {
      if (a.dateReception == null) return 1;
      if (b.dateReception == null) return -1;
      return b.dateReception - a.dateReception;
    }
    return b.numeroLot.localeCompare(a.numeroLot, 'fr', { numeric: true });
  });
  return {
    lignes,
    parLigne: new Map(lignes.map((x) => [x.ligne, x])),
    sortiesParNumero,
    occurrencesNumero,
  };
}
