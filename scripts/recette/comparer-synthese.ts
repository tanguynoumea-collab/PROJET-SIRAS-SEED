// Met la synthèse de l'app à la forme du calcul de référence, puis compare rubrique par rubrique.
// Le résultat ne porte que des comptes : ni nom d'espèce, ni identifiant, ni masse.
import type { Synthese } from '../../src/domaine/stock/syntheseTypes';
import type { ResultatReference } from './reference-synthese';

export interface EcartRubrique {
  rubrique: keyof ResultatReference;
  elements: number;
  ecarts: number;
}

/** Tolérance sur les grammes ; elle laisse exacts les entiers et les dates. */
const TOLERANCE = 1e-6;

export function aplatirSynthese(s: Synthese): ResultatReference {
  const { stock, sousSeuil, vieillissement, aCompleter } = s;
  if (!stock.ok || !sousSeuil.ok || !vieillissement.ok || !aCompleter.ok) {
    throw new Error('Une carte de la synthèse est en échec.');
  }
  const c = aCompleter.valeur;
  return {
    especes: stock.valeur.toutes
      .filter((e) => e.lots > 0)
      .map((e) => ({
        cle: e.cle,
        disponibles: e.disponibles,
        aTrier: e.aTrier,
        masseInconnue: e.masseInconnue,
        trieG: e.trieG,
        brutG: e.brutG,
        plants: e.plants.calculable ? e.plants.nombre : null,
        lotsCalcules: e.plants.calculable ? e.plants.lotsCalcules : 0,
        plusAncienTest: e.plants.calculable ? e.plants.plusAncienTest : null,
      }))
      .sort((a, b) => (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0)),
    horsListe: stock.valeur.horsListe.nombre,
    sousSeuil: sousSeuil.valeur.sous.map((l) => ({
      cle: l.cle,
      trieG: l.trieG,
      seuilG: l.seuilG,
      aVerifier: l.aVerifier,
    })),
    depasses: vieillissement.valeur.depasses.map((l) => l.ligne),
    histogramme: vieillissement.valeur.histogramme.map((h) => ({
      annee: h.annee,
      nombre: h.visuel.nombre,
    })),
    aCompleter: {
      disponibles: c.disponibles,
      jamaisComptes: c.jamaisComptes.nombre,
      jamaisTestes: c.jamaisTestes.nombre,
      testsAnciens: c.testsAnciens.nombre,
      testsSansDate: c.testsSansDate.nombre,
      especesRenseignees: c.especesRenseignees,
      especesEnStock: c.especesEnStock,
    },
  };
}

function egaux(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= TOLERANCE;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const cles = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...cles].every((k) =>
    egaux((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
  );
}

/** Listes comparées position par position : l'ordre compte. */
function ecartsListe(a: readonly unknown[], b: readonly unknown[]): number {
  let ecarts = 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (!egaux(a[i], b[i])) ecarts += 1;
  }
  return ecarts;
}

export function comparer(a: ResultatReference, b: ResultatReference): EcartRubrique[] {
  const liste = (
    rubrique: 'especes' | 'sousSeuil' | 'depasses' | 'histogramme',
  ): EcartRubrique => ({
    rubrique,
    elements: Math.max(a[rubrique].length, b[rubrique].length),
    ecarts: ecartsListe(a[rubrique], b[rubrique]),
  });
  const champs = Object.keys(b.aCompleter) as (keyof ResultatReference['aCompleter'])[];
  return [
    liste('especes'),
    {
      rubrique: 'horsListe',
      elements: Math.max(a.horsListe, b.horsListe),
      ecarts: a.horsListe === b.horsListe ? 0 : 1,
    },
    liste('sousSeuil'),
    liste('depasses'),
    liste('histogramme'),
    {
      rubrique: 'aCompleter',
      elements: champs.length,
      ecarts: champs.filter((k) => a.aCompleter[k] !== b.aCompleter[k]).length,
    },
  ];
}
