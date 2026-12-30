// Filtre du Stock : un seul prédicat pour le compte d'un visuel et pour la liste qu'il ouvre (D-17).
// Pur : « aujourd'hui » est toujours reçu en paramètre.
import { ajouterMois, moisEcoules, moisEcoulesExacts } from '../dates/mois';
import { serieVersDateUtc } from '../dates/serie';
import type { SerieExcel } from '../modele/types';
import type { AttributsEspece } from '../modele/typesV2';
import { normaliserTexte } from '../recherche/normaliser';
import type { LotCalcule } from './vueLots';

export type CritereStock =
  | { type: 'jamais_compte' }
  | { type: 'jamais_teste' }
  | { type: 'test_ancien' }
  | { type: 'test_sans_date' }
  | { type: 'duree_depassee' }
  | { type: 'annee'; annee: number | null }
  | { type: 'hors_liste' };

/** Conditions cumulées. On garde la question, jamais des lignes : elles périmeraient à la relecture. */
export interface FiltreStock {
  statut?: string;
  /** Nom tel qu'écrit dans TabEspeces ; comparé normalisé. */
  espece?: string;
  /** « Encore en stock » : puce à part, cumulable avec un critère (D-16). */
  enStock?: true;
  critere?: CritereStock;
}

export const FILTRE_VIDE: FiltreStock = Object.freeze({});
export const MOIS_TEST_ANCIEN = 12;

export interface ContexteStock {
  aujourdhui: SerieExcel;
  /** Première ligne de TabEspeces par nom normalisé. */
  especes: ReadonlyMap<string, AttributsEspece>;
}

export interface AgeRelatif {
  ageMois: number;
  dureeMois: number;
  rapport: number;
  depassee: boolean;
}

export function creerContexteStock(
  attributs: readonly AttributsEspece[],
  aujourdhui: SerieExcel,
): ContexteStock {
  const especes = new Map<string, AttributsEspece>();
  for (const a of attributs) {
    const cle = normaliserTexte(a.espece);
    if (cle !== '' && !especes.has(cle)) especes.set(cle, a);
  }
  return { aujourdhui, especes };
}

export function estEnStock(l: LotCalcule): boolean {
  return l.famille === 'disponible' || l.famille === 'a_trier' || l.famille === 'masse_inconnue';
}

/** null si la réception est inconnue, l'espèce hors liste ou la durée non renseignée (ou illisible). */
export function ageRelatif(l: LotCalcule, ctx: ContexteStock): AgeRelatif | null {
  const reception = l.lot.dateReception;
  const duree = ctx.especes.get(l.cleEspece)?.dureeConservation;
  if (reception === null || duree?.etat !== 'renseigne') return null;
  return {
    ageMois: moisEcoules(reception, ctx.aujourdhui),
    dureeMois: duree.valeur,
    rapport: moisEcoulesExacts(reception, ctx.aujourdhui) / duree.valeur,
    depassee: ajouterMois(reception, duree.valeur) < ctx.aujourdhui,
  };
}

// Chaque critère est BRUT : il ne restreint pas le statut. Un visuel ajoute lui-même sa condition,
// par exemple « À compléter » ouvre { statut: 'Disponible', critere }.
function predicatCritere(critere: CritereStock, ctx: ContexteStock): (l: LotCalcule) => boolean {
  switch (critere.type) {
    case 'jamais_compte':
      return (l) => l.dernierComptage === null;
    case 'jamais_teste':
      return (l) => l.dernierTestGermination === null;
    case 'test_ancien':
      // 12 mois pile reste récent.
      return (l) => {
        const date = l.dernierTestGermination?.date ?? null;
        return date !== null && ajouterMois(date, MOIS_TEST_ANCIEN) < ctx.aujourdhui;
      };
    case 'test_sans_date':
      return (l) => l.dernierTestGermination !== null && l.dernierTestGermination.date === null;
    case 'duree_depassee':
      return (l) => ageRelatif(l, ctx)?.depassee === true;
    case 'annee':
      // La date de réception seule : LotCalcule.annees ajoute l'année du numéro de lot.
      return (l) => {
        const date = l.lot.dateReception;
        return (date === null ? null : serieVersDateUtc(date).getUTCFullYear()) === critere.annee;
      };
    case 'hors_liste':
      return (l) => !ctx.especes.has(l.cleEspece);
    default: {
      const inconnu: never = critere;
      throw new Error(`Critère inconnu : ${JSON.stringify(inconnu)}`);
    }
  }
}

export function predicatDe(f: FiltreStock, ctx: ContexteStock): (l: LotCalcule) => boolean {
  const { statut, enStock } = f;
  const espece = f.espece === undefined ? undefined : normaliserTexte(f.espece);
  const critere = f.critere === undefined ? undefined : predicatCritere(f.critere, ctx);
  return (l) =>
    (statut === undefined || l.statut === statut) &&
    (espece === undefined || l.cleEspece === espece) &&
    (enStock === undefined || estEnStock(l)) &&
    (critere === undefined || critere(l));
}

/** Du plus dépassé au moins dépassé, puis réception la plus ancienne, puis ligne (D-19). */
function trierParDepassement(lots: readonly LotCalcule[], ctx: ContexteStock): LotCalcule[] {
  return lots
    .map((lot) => ({ lot, rapport: ageRelatif(lot, ctx)?.rapport ?? 0 }))
    .sort(
      (a, b) =>
        b.rapport - a.rapport ||
        (a.lot.lot.dateReception ?? 0) - (b.lot.lot.dateReception ?? 0) ||
        a.lot.ligne - b.lot.ligne,
    )
    .map((x) => x.lot);
}

/** Sans condition, rend le tableau reçu. L'ordre reçu est gardé, sauf pour `duree_depassee`. */
export function filtrerLots(
  lots: readonly LotCalcule[],
  f: FiltreStock,
  ctx: ContexteStock,
): readonly LotCalcule[] {
  if (nombreDeConditions(f) === 0) return lots;
  const retenus = lots.filter(predicatDe(f, ctx));
  return f.critere?.type === 'duree_depassee' ? trierParDepassement(retenus, ctx) : retenus;
}

export function nombreDeConditions(f: FiltreStock): number {
  return [f.statut, f.espece, f.enStock, f.critere].filter((x) => x !== undefined).length;
}
