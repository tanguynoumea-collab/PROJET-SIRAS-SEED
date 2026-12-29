// Vue calculée par lot du format v2 (APP-07, GERM-02). Aucune lecture des colonnes calculées du
// classeur : tout vient des règles partagées de statut.ts et identifiant.ts (D-03).
import { serieVersDateUtc } from '../dates/serie';
import { analyserNumeroLot } from '../lot/numeroLot';
import type { ClasseurV2, LotV2, MouvementV2, TestV2 } from '../modele/typesV2';
import { normaliserTexte } from '../recherche/normaliser';
import { cleIdentifiant, indexerParIdentifiant } from './identifiant';
import {
  arrondir3,
  calculerRestantV2,
  calculerStatutV2,
  dernierTest,
  grainesDisponibles,
} from './statut';

export type FamilleStatut = 'disponible' | 'a_trier' | 'masse_inconnue' | 'epuise' | 'cloture';

export function familleStatut(statut: string): FamilleStatut {
  if (statut === 'Disponible') return 'disponible';
  if (statut === 'À trier') return 'a_trier';
  if (statut === 'Masse inconnue') return 'masse_inconnue';
  if (statut === 'Épuisé') return 'epuise';
  return 'cloture';
}

export const STATUTS_FILTRE = [
  'Disponible',
  'À trier',
  'Masse inconnue',
  'Épuisé',
  'Épuisé (historique)',
  'Éliminé',
  'Fusionné',
  'Introuvable',
] as const;

export interface LotCalcule {
  ligne: number;
  lot: LotV2;
  cle: string;
  code: string | null;
  /** Nom normalisé de l'espèce, '' si absent : seule clé de rapprochement avec TabEspeces (D-13). */
  cleEspece: string;
  numeroGroupe: string;
  restantG: number | null;
  statut: string;
  famille: FamilleStatut;
  dernierComptage: { date: number | null; valeur: number } | null;
  dernierTestGermination: { date: number | null; valeur: number } | null;
  grainesDisponibles: number | null;
  sortiBrutG: number;
  mouvements: readonly MouvementV2[];
  tests: readonly TestV2[];
  identifiantEnDouble: boolean;
  annees: ReadonlySet<number>;
  haystack: string;
}

export interface MouvementVu {
  mouvement: MouvementV2;
  lot: LotCalcule | null;
}

export interface VueBase {
  lots: readonly LotCalcule[];
  parLigne: ReadonlyMap<number, LotCalcule>;
  parCle: ReadonlyMap<string, readonly LotCalcule[]>;
  compteurs: Readonly<Record<string, number>>;
  mouvements: readonly MouvementVu[];
  mouvementsNonRattaches: readonly MouvementV2[];
}

/** Date décroissante (sans date en dernier), puis ligne décroissante. */
function comparerRecents(
  a: { date: number | null; ligne: number },
  b: { date: number | null; ligne: number },
): number {
  if (a.date !== b.date) {
    if (a.date === null) return 1;
    if (b.date === null) return -1;
    return b.date - a.date;
  }
  return b.ligne - a.ligne;
}

export function calculerVue(c: ClasseurV2): VueBase {
  const codes = new Map<string, string>();
  for (const e of c.listes.especes) {
    if (e.code !== null && e.code !== '') codes.set(normaliserTexte(e.espece), e.code);
  }
  const mouvementsParLot = indexerParIdentifiant(c.mouvements);
  const testsParLot = indexerParIdentifiant(c.tests);
  const occurrences = new Map<string, number>();
  for (const l of c.lots) {
    const cle = cleIdentifiant(l.identifiant);
    occurrences.set(cle, (occurrences.get(cle) ?? 0) + 1);
  }

  const calcules: LotCalcule[] = c.lots.map((lot) => {
    const cle = cleIdentifiant(lot.identifiant);
    const mvts = [...(mouvementsParLot.get(cle) ?? [])].sort(comparerRecents);
    const tests = [...(testsParLot.get(cle) ?? [])].sort(comparerRecents);
    // Les règles partagées travaillent dans l'ordre du classeur (première ligne en cas d'égalité).
    const mvtsClasseur = mouvementsParLot.get(cle) ?? [];
    const testsClasseur = testsParLot.get(cle) ?? [];
    const restantG = calculerRestantV2(lot.masseTrieeG, mvtsClasseur);
    const statut = calculerStatutV2({
      masseBruteG: lot.masseBruteG,
      masseTrieeG: lot.masseTrieeG,
      cloture: lot.cloture,
      clotureAnnulee: lot.clotureAnnulee,
      restantG,
    });
    const dernierComptage = dernierTest(
      testsClasseur.map((t) => ({
        identifiant: t.identifiant,
        date: t.date,
        type: t.type,
        valeur: t.grainesParGramme,
      })),
      'comptage',
    );
    const dernierTestGermination = dernierTest(
      testsClasseur.map((t) => ({
        identifiant: t.identifiant,
        date: t.date,
        type: t.type,
        valeur: t.tauxGermination,
      })),
      'germination',
    );
    let sortiBrut = 0;
    for (const m of mvtsClasseur) {
      if (m.masseG !== null && m.porteSur?.toLowerCase() === 'brut') sortiBrut += m.masseG;
    }
    const cleEspece = lot.espece === null ? '' : normaliserTexte(lot.espece);
    const code = cleEspece === '' ? null : (codes.get(cleEspece) ?? null);
    const annees = new Set<number>();
    if (lot.dateReception !== null)
      annees.add(serieVersDateUtc(lot.dateReception).getUTCFullYear());
    const analyse = lot.numeroLot === null ? null : analyserNumeroLot(lot.numeroLot);
    if (analyse) annees.add(2000 + analyse.aa);
    const numero = lot.numeroLot;
    return {
      ligne: lot.ligne,
      lot,
      cle,
      code,
      cleEspece,
      numeroGroupe:
        numero !== null && /^[0-9]{6}$/.test(numero)
          ? `${numero.slice(0, 2)} ${numero.slice(2, 4)} ${numero.slice(4, 6)}`
          : (numero ?? lot.identifiant),
      restantG,
      statut,
      famille: familleStatut(statut),
      dernierComptage,
      dernierTestGermination,
      grainesDisponibles: grainesDisponibles(restantG, dernierComptage?.valeur ?? null),
      sortiBrutG: arrondir3(sortiBrut),
      mouvements: mvts,
      tests,
      identifiantEnDouble: (occurrences.get(cle) ?? 0) > 1,
      annees,
      haystack: normaliserTexte(
        [
          lot.identifiant,
          lot.numeroLot,
          lot.espece,
          code,
          lot.commune,
          lot.site,
          lot.client,
          lot.collecteur,
          lot.lieuStockage,
        ]
          .filter((x): x is string => x !== null && x !== '')
          .join(' '),
      ),
    };
  });

  calcules.sort((a, b) => {
    const da = a.lot.dateReception;
    const db = b.lot.dateReception;
    if (da !== db) {
      if (da === null) return 1;
      if (db === null) return -1;
      return db - da;
    }
    return (b.lot.numeroLot ?? '').localeCompare(a.lot.numeroLot ?? '', 'fr', { numeric: true });
  });

  const parCle = new Map<string, LotCalcule[]>();
  for (const lc of calcules) {
    const g = parCle.get(lc.cle);
    if (g) g.push(lc);
    else parCle.set(lc.cle, [lc]);
  }
  const compteurs: Record<string, number> = {};
  for (const lc of calcules) compteurs[lc.statut] = (compteurs[lc.statut] ?? 0) + 1;

  const mouvements: MouvementVu[] = [];
  const nonRattaches: MouvementV2[] = [];
  for (const m of c.mouvements) {
    const candidats =
      m.identifiant === null || m.identifiant === ''
        ? undefined
        : parCle.get(cleIdentifiant(m.identifiant));
    const lot = candidats !== undefined && candidats.length === 1 ? candidats[0]! : null;
    if (lot === null) nonRattaches.push(m);
    mouvements.push({ mouvement: m, lot });
  }
  mouvements.sort((a, b) => b.mouvement.ligne - a.mouvement.ligne);

  return {
    lots: calcules,
    parLigne: new Map(calcules.map((x) => [x.ligne, x])),
    parCle,
    compteurs,
    mouvements,
    mouvementsNonRattaches: nonRattaches,
  };
}
