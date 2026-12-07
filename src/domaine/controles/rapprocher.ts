// Rapprochement d'un texte saisi avec une liste du classeur (D-02). Aucune dépendance, jamais de choix silencieux.
import { normaliserTexte } from '../recherche/normaliser';

export interface EntreeListe {
  valeur: string;
  code?: string | null;
}

interface EntreePreparee {
  valeur: string;
  normalisee: string;
  mots: string[];
  codeRepli: string | null;
}

export type ListePreparee = readonly EntreePreparee[];

export interface Candidat {
  valeur: string;
  score: number;
}

export interface ResultatRapprochement {
  statut: 'exact' | 'candidats' | 'aucun';
  valeur?: string;
  candidats: Candidat[];
}

export const SCORE_MIN_CANDIDAT = 0.6;
export const MAX_CANDIDATS = 5;

/** Repli des confusions de lecture manuscrite, pour les codes seulement : 0/O, 1/I/l, 5/S. */
function replierCode(code: string): string {
  return code
    .toLowerCase()
    .replace(/o/g, '0')
    .replace(/[il]/g, '1')
    .replace(/s/g, '5')
    .replace(/\s+/g, '');
}

/** Précalcule les formes normalisées une fois par base chargée. */
export function preparerListe(entrees: readonly EntreeListe[]): ListePreparee {
  return entrees
    .filter((e) => e.valeur.trim() !== '')
    .map((e) => {
      const normalisee = normaliserTexte(e.valeur);
      return {
        valeur: e.valeur,
        normalisee,
        mots: normalisee.split(/[^a-z0-9']+/).filter(Boolean),
        codeRepli: e.code && e.code.trim() !== '' ? replierCode(e.code) : null,
      };
    });
}

/** Distance de Damerau-Levenshtein (transpositions adjacentes incluses). */
export function distanceDamerauLevenshtein(a: string, b: string): number {
  const n = a.length;
  const m = b.length;
  if (n === 0) return m;
  if (m === 0) return n;
  const d: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 0; i <= n; i++) d[i]![0] = i;
  for (let j = 0; j <= m; j++) d[0]![j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cout = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cout);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = v;
    }
  }
  return d[n]![m]!;
}

function scoreEntree(
  saisie: string,
  motsSaisie: string[],
  codeSaisie: string,
  e: EntreePreparee,
): number {
  if (saisie === e.normalisee) return 1;
  if (e.codeRepli !== null && codeSaisie === e.codeRepli) return 0.98;
  let score = 0;
  // Préfixe ou inclusion de mots : chaque mot de la saisie commence un mot de l'entrée, ou l'inverse.
  if (saisie.length >= 3 && motsSaisie.length > 0) {
    const saisieDansEntree = motsSaisie.every((m) => e.mots.some((x) => x.startsWith(m)));
    const entreeDansSaisie =
      e.mots.length > 0 && e.mots.every((x) => motsSaisie.some((m) => m.startsWith(x)));
    if (saisieDansEntree || entreeDansSaisie) score = 0.85;
  }
  const dist = distanceDamerauLevenshtein(saisie, e.normalisee);
  const proche = 1 - dist / Math.max(saisie.length, e.normalisee.length);
  return Math.max(score, proche);
}

/**
 * Rapproche un texte d'une liste préparée. `exact` seulement si le texte normalisé (accents, casse,
 * espaces) est égal à une entrée, ou s'il correspond à un code (avec repli des confusions). Tout
 * autre cas, même très proche (terminaison différente), rend des candidats sans valeur retenue.
 */
export function rapprocher(saisie: string, liste: ListePreparee): ResultatRapprochement {
  const norm = normaliserTexte(saisie);
  if (norm === '') return { statut: 'aucun', candidats: [] };
  const motsSaisie = norm.split(/[^a-z0-9']+/).filter(Boolean);
  const codeSaisie = replierCode(norm);
  const meilleurs = new Map<string, number>();
  const egalNom = new Set<string>();
  const egalCode = new Set<string>();
  for (const e of liste) {
    if (norm === e.normalisee) egalNom.add(e.valeur);
    else if (e.codeRepli !== null && codeSaisie === e.codeRepli) egalCode.add(e.valeur);
    const s = scoreEntree(norm, motsSaisie, codeSaisie, e);
    if (s < SCORE_MIN_CANDIDAT) continue;
    const avant = meilleurs.get(e.valeur);
    if (avant === undefined || s > avant) meilleurs.set(e.valeur, s);
  }
  const tous = [...meilleurs.entries()]
    .map(([valeur, score]) => ({ valeur, score }))
    .sort((a, b) => b.score - a.score || a.valeur.localeCompare(b.valeur, 'fr'));
  const candidats = tous.slice(0, MAX_CANDIDATS);
  if (candidats.length === 0) return { statut: 'aucun', candidats: [] };
  // Égalité de nom d'abord, puis code ; une égalité ambiguë (deux valeurs) n'est jamais exacte.
  const egal = egalNom.size > 0 ? egalNom : egalCode;
  if (egal.size === 1) {
    const valeur = [...egal][0]!;
    return { statut: 'exact', valeur, candidats };
  }
  return { statut: 'candidats', candidats };
}

export interface ResultatLieu extends ResultatRapprochement {
  /** Texte libre construit si l'utilisatrice garde sa valeur : « Commune (site) », ou la commune seule. */
  texteLibre: string;
}

/** Lieu de collecte : deux cases sur la fiche, une colonne dans l'Excel (question ouverte). */
export function rapprocherLieu(commune: string, site: string, sites: ListePreparee): ResultatLieu {
  const c = commune.trim();
  const s = site.trim();
  const texteLibre = c !== '' && s !== '' ? `${c} (${s})` : c !== '' ? c : s;
  if (texteLibre === '') return { statut: 'aucun', candidats: [], texteLibre };

  const essais: { texte: string; plafond: number }[] = [];
  if (c !== '' && s !== '') {
    essais.push({ texte: `${c} (${s})`, plafond: 1 }, { texte: `${c} ${s}`, plafond: 1 });
    // Une case seule ne suffit pas quand l'autre est remplie : jamais exacte, seulement proposée.
    essais.push({ texte: c, plafond: 0.9 }, { texte: s, plafond: 0.9 });
  } else {
    essais.push({ texte: texteLibre, plafond: 1 });
  }

  const fusion = new Map<string, number>();
  for (const essai of essais) {
    const r = rapprocher(essai.texte, sites);
    if (essai.plafond === 1 && r.statut === 'exact') return { ...r, texteLibre };
    for (const cand of r.candidats) {
      const sc = Math.min(cand.score, essai.plafond);
      const avant = fusion.get(cand.valeur);
      if (avant === undefined || sc > avant) fusion.set(cand.valeur, sc);
    }
  }
  const candidats = [...fusion.entries()]
    .map(([valeur, score]) => ({ valeur, score }))
    .sort((a, b) => b.score - a.score || a.valeur.localeCompare(b.valeur, 'fr'))
    .slice(0, MAX_CANDIDATS);
  return { statut: candidats.length > 0 ? 'candidats' : 'aucun', candidats, texteLibre };
}
