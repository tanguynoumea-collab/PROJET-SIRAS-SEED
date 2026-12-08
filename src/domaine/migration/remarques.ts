// Lecture des Remarques v1 (D-06, D-18, LOT-04, GERM-01) : motifs nommés, provenance, conservation.
// Les motifs s'appliquent au texte d'origine ; chiffres écrits [0-9].
import type { SerieExcel } from '../modele/types';
import { serieDepuisIso } from '../dates/serie';
import { normaliserTexte } from '../recherche/normaliser';
import type { Cloture, MotifCloture } from '../stock/valeursV2';

export type MotifRemarque =
  | 'masse_origine'
  | 'sorties_anterieures'
  | 'nombre_sacs'
  | 'lieu_stockage'
  | 'ancien_numero'
  | 'test_germination'
  | 'comptage'
  | 'cloture';

export type ValeurFragment =
  | { type: 'masse'; grammes: number }
  | { type: 'entier'; n: number }
  | { type: 'texte'; texte: string }
  | { type: 'test'; date: SerieExcel | null; tauxFraction: number }
  | { type: 'comptage'; date: SerieExcel | null; grainesParGramme: number }
  | { type: 'cloture'; cloture: Cloture; motif: MotifCloture | null; fusionneDans: string | null };

export interface Fragment {
  motif: MotifRemarque;
  debut: number;
  fin: number;
  texte: string;
  valeur: ValeurFragment;
}

export interface LectureRemarque {
  origine: string;
  fragments: Fragment[];
  /** Morceaux de l'origine entre les fragments : toujours fragments.length + 1 éléments (éventuellement vides). */
  resteBrut: string[];
  reste: string | null;
  alertes: string[];
}

export interface ContexteRemarque {
  lieuxStockage: readonly string[];
}

const NOMBRE = String.raw`(?<ent>[0-9]{1,3}(?:[ \u00a0\u202f][0-9]{3})+|[0-9]+)(?:[.,](?<dec>[0-9]+))?`;
const DATE = String.raw`(?<j>[0-9]{1,2})[\/.\-](?<m>[0-9]{1,2})[\/.\-](?<a>[0-9]{2,4})`;
const E = '[eéèEÉÈ]';
const APOS = "['’ʼ]";

interface DefMotif {
  motif: MotifRemarque;
  nom: string;
  regex: RegExp;
}

export const MOTIFS_REMARQUE: readonly DefMotif[] = [
  {
    motif: 'masse_origine',
    nom: 'masse_origine',
    regex: new RegExp(
      String.raw`Masse\s+tri${E}e\s+d${APOS}origine[^:]*:\s*${NOMBRE}\s*(?<u>kg|g)\b\.?`,
      'giu',
    ),
  },
  {
    motif: 'sorties_anterieures',
    nom: 'sorties_anterieures',
    regex: new RegExp(
      String.raw`Sorties?\s+not${E}es?\s+avant\s+[^:]*:\s*${NOMBRE}\s*(?<u>kg|g)?\b\.?`,
      'giu',
    ),
  },
  {
    motif: 'test_germination',
    nom: 'test_germination',
    regex: new RegExp(
      String.raw`(?:(?:second|autre)\s+)?(?:test\s+(?:de\s+)?germ(?:in(?:ation)?)?\.?|germination)\s*(?:pr${E}c${E}dents?\s*)?(?:du|le|en)?\s*\(?\s*(?:${DATE})?\s*\)?\s*[:=]?\s*${NOMBRE}\s*%`,
      'giu',
    ),
  },
  {
    motif: 'comptage',
    nom: 'comptage',
    regex: new RegExp(
      String.raw`comptages?\s*(?:effectu${E}s?\s*)?(?:du|le)?\s*(?:${DATE})?\s*[:=]?\s*${NOMBRE}\s*(?:graines?|gr?)\s*\/\s*g\b`,
      'giu',
    ),
  },
  {
    motif: 'cloture',
    nom: 'cloture_epuise',
    regex: new RegExp(String.raw`enti${E}rement\s+(?:fourni|sem${E})e?s?`, 'giu'),
  },
  {
    motif: 'cloture',
    nom: 'cloture_elimine',
    regex: new RegExp(String.raw`${E}limin${E}e?s?(?:\s*\([^)]*\))?`, 'giu'),
  },
  {
    motif: 'cloture',
    nom: 'cloture_fusionne',
    regex: new RegExp(
      String.raw`fusionn${E}e?s?(?:\s+(?:avec|dans|au)\s+(?:le\s+)?(?:lot\s+)?(?:n[°o]\s*)?(?<lot>[0-9]{6}[A-Za-z]*))?`,
      'giu',
    ),
  },
  {
    motif: 'cloture',
    nom: 'cloture_introuvable',
    regex: new RegExp(
      String.raw`introuvables?(?:\s+(?:[àaÀA]|lors\s+de)\s+l${APOS}inventaire)?`,
      'giu',
    ),
  },
  {
    motif: 'ancien_numero',
    nom: 'ancien_numero',
    regex: new RegExp(
      String.raw`ancien\s+(?:n°|no\b|num${E}ro)\s*(?:de\s+lot\s*)?:?\s*(?<val>[A-Za-z0-9](?:[A-Za-z0-9\-\/.]*[A-Za-z0-9])?)`,
      'giu',
    ),
  },
  {
    motif: 'nombre_sacs',
    nom: 'nombre_sacs',
    regex: /\b(?:Nombre\s+de\s+sacs[^:\n]*:\s*(?<n>[0-9]+)|(?<n2>[0-9]+)\s*sacs?\b)/giu,
  },
];

function echapper(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

function nombre(g: Record<string, string | undefined>): number {
  const ent = (g.ent ?? '0').replace(/[ \u00a0\u202f]/g, '');
  return Number(g.dec ? `${ent}.${g.dec}` : ent);
}

function dateDe(g: Record<string, string | undefined>): SerieExcel | null {
  if (!g.j || !g.m || !g.a) return null;
  let annee = Number(g.a);
  if (g.a.length === 2) annee += 2000;
  else if (g.a.length !== 4) return null;
  const iso = `${String(annee).padStart(4, '0')}-${g.m.padStart(2, '0')}-${g.j.padStart(2, '0')}`;
  return serieDepuisIso(iso);
}

function motifCloture(origine: string): MotifCloture {
  const n = normaliserTexte(origine);
  if (n.includes('immature')) return 'Graines immatures';
  if (n.includes('parasit')) return 'Graines parasitées';
  if (n.includes('inventaire')) return "Éliminé à l'inventaire";
  return 'Autre';
}

function valeurDe(
  nom: string,
  g: Record<string, string | undefined>,
  origine: string,
  texteCorrespondance: string,
): ValeurFragment {
  switch (nom) {
    case 'masse_origine':
    case 'sorties_anterieures': {
      const v = nombre(g);
      return { type: 'masse', grammes: g.u?.toLowerCase() === 'kg' ? v * 1000 : v };
    }
    case 'test_germination':
      return { type: 'test', date: dateDe(g), tauxFraction: nombre(g) / 100 };
    case 'comptage':
      return { type: 'comptage', date: dateDe(g), grainesParGramme: nombre(g) };
    case 'cloture_epuise':
      return { type: 'cloture', cloture: 'Épuisé (historique)', motif: null, fusionneDans: null };
    case 'cloture_elimine':
      return {
        type: 'cloture',
        cloture: 'Éliminé',
        motif: motifCloture(origine),
        fusionneDans: null,
      };
    case 'cloture_fusionne':
      return { type: 'cloture', cloture: 'Fusionné', motif: null, fusionneDans: g.lot ?? null };
    case 'cloture_introuvable':
      return { type: 'cloture', cloture: 'Introuvable', motif: null, fusionneDans: null };
    case 'ancien_numero':
      return { type: 'texte', texte: g.val ?? '' };
    case 'nombre_sacs':
      return { type: 'entier', n: Number(g.n ?? g.n2) };
    default:
      return { type: 'texte', texte: texteCorrespondance };
  }
}

const SEPARATEURS = /^[\s;,.\-–/]+|[\s;,.\-–/]+$/g;

function nettoyerReste(morceaux: readonly string[]): string | null {
  const nets = morceaux.map((m) => m.replace(SEPARATEURS, '')).filter((m) => m !== '');
  const joint = nets.join(' ').replace(/\s+/g, ' ').trim();
  return joint === '' ? null : joint;
}

export function lireRemarque(remarque: string | null, contexte: ContexteRemarque): LectureRemarque {
  if (remarque == null || remarque.trim() === '') {
    return {
      origine: remarque ?? '',
      fragments: [],
      resteBrut: [remarque ?? ''],
      reste: null,
      alertes: [],
    };
  }
  const defs: { motif: MotifRemarque; nom: string; regex: RegExp }[] = [...MOTIFS_REMARQUE];
  for (const lieu of contexte.lieuxStockage) {
    if (lieu.length < 3) continue;
    defs.push({
      motif: 'lieu_stockage',
      nom: 'lieu_stockage',
      regex: new RegExp(
        String.raw`(?:stock${E}e?s?\s+(?:en|au|[àaÀA]|dans)\s+(?:la\s+|le\s+)?)?${echapper(lieu)}`,
        'giu',
      ),
    });
  }
  const retenus: Fragment[] = [];
  const chevauche = (d: number, f: number): boolean =>
    retenus.some((r) => d < r.fin && f > r.debut);
  for (const def of defs) {
    def.regex.lastIndex = 0;
    for (const m of remarque.matchAll(def.regex)) {
      const debut = m.index;
      const fin = debut + m[0].length;
      if (m[0].length === 0 || chevauche(debut, fin)) continue;
      let valeur = valeurDe(def.nom, m.groups ?? {}, remarque, m[0]);
      if (def.nom === 'lieu_stockage') {
        const trouve = contexte.lieuxStockage.find(
          (l) => l.length >= 3 && m[0].toLowerCase().endsWith(l.toLowerCase()),
        );
        valeur = { type: 'texte', texte: trouve ?? m[0] };
      }
      retenus.push({ motif: def.motif, debut, fin, texte: m[0], valeur });
    }
  }
  retenus.sort((a, b) => a.debut - b.debut);
  const resteBrut: string[] = [];
  let curseur = 0;
  for (const f of retenus) {
    resteBrut.push(remarque.slice(curseur, f.debut));
    curseur = f.fin;
  }
  resteBrut.push(remarque.slice(curseur));
  const alertes: string[] = [];
  for (const m of remarque.matchAll(/ATTENTION\s*:[^.!?\n]*[.!?]?/g)) alertes.push(m[0].trim());
  return {
    origine: remarque,
    fragments: retenus,
    resteBrut,
    reste: nettoyerReste(resteBrut),
    alertes,
  };
}

export function formeRemarque(texte: string): string {
  return texte
    .replace(/\p{L}+/gu, 'a')
    .replace(/[0-9]+/g, '9')
    .replace(/\s+/g, ' ')
    .trim();
}
