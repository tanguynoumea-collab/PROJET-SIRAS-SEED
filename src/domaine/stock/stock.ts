import type { Lot, Sortie } from '../modele/types';

export type StatutStock =
  | { type: 'connu'; restantG: number; grainesDisponibles: number | null }
  | {
      type: 'inconnu';
      motif: 'masse_vide' | 'masse_zero_sans_remarque' | 'masse_origine_en_remarque';
      masseOrigineG?: number | null;
    }
  | {
      type: 'epuise';
      motif: 'elimine' | 'entierement_fourni' | 'entierement_seme';
      masseOrigineG?: number | null;
    };

// D-17 précisé par l'orchestrateur : une mention explicite d'épuisement l'emporte sur « Masse triée d'origine ».
// À confirmer par Tanguy (item 01-D2).
export const MOTS_EPUISE = {
  elimine: 'elimine',
  entierement_fourni: 'entierement fourni',
  entierement_seme: 'entierement seme',
} as const;

const MARQUEUR_ORIGINE = "masse triee d'origine";

/** NFD, sans diacritiques, minuscules, apostrophe droite, espaces simples. */
export function normaliserRemarque(r: string): string {
  return r
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2019\u2018\u02bc]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function mentionsRemarque(remarque: string | null): {
  epuise: keyof typeof MOTS_EPUISE | null;
  masseOrigine: boolean;
} {
  if (remarque == null) return { epuise: null, masseOrigine: false };
  const n = normaliserRemarque(remarque);
  let epuise: keyof typeof MOTS_EPUISE | null = null;
  for (const cle of Object.keys(MOTS_EPUISE) as (keyof typeof MOTS_EPUISE)[]) {
    if (n.includes(MOTS_EPUISE[cle])) {
      epuise = cle;
      break;
    }
  }
  return { epuise, masseOrigine: n.includes(MARQUEUR_ORIGINE) };
}

export function extraireMasseOrigine(remarque: string): number | null {
  const m = /masse triee d'origine[^:]*:\s*([0-9]+(?:[.,][0-9]+)?)\s*(kg|g)\b/.exec(
    normaliserRemarque(remarque),
  );
  if (!m) return null;
  const valeur = Number((m[1] ?? '').replace(',', '.'));
  if (!Number.isFinite(valeur)) return null;
  return m[2] === 'kg' ? valeur * 1000 : valeur;
}

const arrondirCentiemes = (x: number): number => Math.round(x * 100) / 100;

export function calculerStock(
  lot: Pick<Lot, 'masseTrieeG' | 'grainesParGramme' | 'remarques'>,
  sortiesDuLot: readonly Pick<Sortie, 'poidsFourniG'>[],
): StatutStock {
  const masse = lot.masseTrieeG;
  if (masse == null) return { type: 'inconnu', motif: 'masse_vide' };
  if (masse === 0) {
    const { epuise, masseOrigine } = mentionsRemarque(lot.remarques);
    const origine = lot.remarques != null ? extraireMasseOrigine(lot.remarques) : null;
    const extra = origine != null ? { masseOrigineG: origine } : {};
    if (epuise) return { type: 'epuise', motif: epuise, ...extra };
    if (masseOrigine) return { type: 'inconnu', motif: 'masse_origine_en_remarque', ...extra };
    return { type: 'inconnu', motif: 'masse_zero_sans_remarque' };
  }
  let somme = 0;
  for (const s of sortiesDuLot) if (s.poidsFourniG != null) somme += s.poidsFourniG;
  const restantG = arrondirCentiemes(masse - somme);
  const grainesDisponibles =
    lot.grainesParGramme == null ? null : Math.round(restantG * lot.grainesParGramme);
  return { type: 'connu', restantG, grainesDisponibles };
}

export function indexerSortiesParLot(sorties: readonly Sortie[]): Map<string, Sortie[]> {
  const index = new Map<string, Sortie[]>();
  for (const s of sorties) {
    const liste = index.get(s.numeroLot);
    if (liste) liste.push(s);
    else index.set(s.numeroLot, [s]);
  }
  return index;
}

export function libelleStock(s: StatutStock): string {
  if (s.type === 'inconnu') return 'Stock inconnu';
  if (s.type === 'epuise') return 'Épuisé';
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(s.restantG)} g`;
}
