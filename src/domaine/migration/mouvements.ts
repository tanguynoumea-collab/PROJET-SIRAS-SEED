// Sorties v1 en mouvements typés, rattachement aux lots, ajustements de reprise (D-14, D-19, MVT-02).
import type { Sortie } from '../modele/types';
import { normaliserTexte } from '../recherche/normaliser';
import { cleIdentifiant } from '../stock/identifiant';
import { LIBELLE_REPRISE_HISTORIQUE, type TypeMouvement } from '../stock/valeursV2';
import type { Decisions } from './decisions';
import {
  ErreurMigration,
  ligneVide,
  poser,
  type AnomalieV2,
  type LigneTable,
  type SuiviSortie,
} from './types';

/** Comparaison sans casse et sans rognage, comme SUMIFS d'Excel. */
export const cleNumero = (n: string): string => n.toLowerCase();

const RE_AJUSTEMENT =
  /\b(correction|corrige|corrigee|rectification|ajustement|inventaire|regularisation|erreur)\b/;
const RE_VENTE = /\b(vente|ventes|vendu|vendue|vendus|vendues)\b/;
const RE_SEMIS = /\b(semis|seme|semee|semes|semees|pepiniere|pepinieres)\b/;

/** D-19 : l'ajustement est testé avant la vente, la vente avant le semis ; sinon sortie chantier. */
export function typerSortie(destination: string | null): TypeMouvement {
  const n = normaliserTexte(destination ?? '');
  if (RE_AJUSTEMENT.test(n)) return "ajustement d'inventaire";
  if (RE_VENTE.test(n)) return 'vente';
  if (RE_SEMIS.test(n)) return 'semis pépinière';
  return 'sortie chantier';
}

function anomalieSortie(
  categorie: 'sortie_ambigue' | 'sortie_orpheline',
  s: Sortie,
  identifiant: string | null,
  detail: string,
  tranchee: boolean,
): AnomalieV2 {
  return {
    categorie,
    feuilleV1: 'Sorties',
    ligneV1: s.ligne,
    identifiant,
    numeroLot: s.numeroLot,
    valeurEnCause: s.numeroLot,
    detail,
    tranchee,
  };
}

function ligneMouvement(
  identifiant: string | null,
  date: number | null,
  type: TypeMouvement,
  masse: number | null,
  destination: string | null,
  remarques: string | null,
  numeroV1: string,
): LigneTable {
  const l = ligneVide('TabMouvements');
  poser(l, 'TabMouvements', 'identifiant', identifiant);
  poser(l, 'TabMouvements', 'date', date);
  poser(l, 'TabMouvements', 'typeMouvement', type);
  poser(l, 'TabMouvements', 'porteSur', 'trié');
  poser(l, 'TabMouvements', 'masse', masse);
  poser(l, 'TabMouvements', 'destination', destination);
  poser(l, 'TabMouvements', 'remarques', remarques);
  poser(l, 'TabMouvements', 'numeroLotV1', numeroV1);
  return l;
}

function inapplicable(ligne: number, numero: string): ErreurMigration {
  return new ErreurMigration(
    'decision_inapplicable',
    `Décision inapplicable : la ligne ${ligne} ne porte pas le numéro ${numero}. Le classeur a changé : mettez le fichier de décisions à jour.`,
  );
}

export function rattacherSorties(
  sorties: readonly Sortie[],
  lots: readonly { numeroLot: string; identifiant: string }[],
  decisions: Pick<Decisions, 'sorties'>,
): { lignes: LigneTable[]; suivi: SuiviSortie[]; anomalies: AnomalieV2[] } {
  const parNumero = new Map<string, string[]>();
  for (const l of lots) {
    const cle = cleNumero(l.numeroLot);
    const g = parNumero.get(cle);
    if (g) g.push(l.identifiant);
    else parNumero.set(cle, [l.identifiant]);
  }
  const identifiantsConnus = new Set(lots.map((l) => cleIdentifiant(l.identifiant)));
  const decidees = new Map<number, (typeof decisions.sorties)[number]>();
  for (const d of decisions.sorties) {
    const s = sorties.find((x) => x.ligne === d.ligneV1);
    if (s === undefined || s.numeroLot !== d.numeroLot) throw inapplicable(d.ligneV1, d.numeroLot);
    if (d.identifiant !== undefined && !identifiantsConnus.has(cleIdentifiant(d.identifiant))) {
      throw new ErreurMigration(
        'decision_inapplicable',
        `Décision inapplicable : l'identifiant ${d.identifiant} (ligne ${d.ligneV1}) ne désigne aucun lot. Le classeur a changé : mettez le fichier de décisions à jour.`,
      );
    }
    decidees.set(d.ligneV1, d);
  }
  const lignes: LigneTable[] = [];
  const suivi: SuiviSortie[] = [];
  const anomalies: AnomalieV2[] = [];
  for (const s of sorties) {
    const decision = decidees.get(s.ligne);
    const candidats = parNumero.get(cleNumero(s.numeroLot)) ?? [];
    let identifiant: string | null = candidats.length === 1 ? candidats[0]! : null;
    const tranchee = decision?.identifiant !== undefined;
    if (candidats.length === 0) {
      anomalies.push(
        anomalieSortie(
          'sortie_orpheline',
          s,
          decision?.identifiant ?? null,
          `Aucun lot ne porte le numéro ${s.numeroLot}.`,
          tranchee,
        ),
      );
    } else if (candidats.length > 1) {
      anomalies.push(
        anomalieSortie(
          'sortie_ambigue',
          s,
          decision?.identifiant ?? null,
          `${candidats.length} lots portent le numéro ${s.numeroLot}.`,
          tranchee,
        ),
      );
    }
    if (decision?.identifiant !== undefined) identifiant = decision.identifiant;
    const type = decision?.type ?? typerSortie(s.destination);
    lignes.push(
      ligneMouvement(
        identifiant,
        s.dateSortie,
        type,
        s.poidsFourniG,
        s.destination,
        s.remarques,
        s.numeroLot,
      ),
    );
    suivi.push({
      ligneV1: s.ligne,
      numeroLot: s.numeroLot,
      identifiant,
      type,
      regle: decision === undefined ? 'libelle' : 'decision',
    });
  }
  return { lignes, suivi, anomalies };
}

export function ligneAjustementReprise(
  identifiant: string,
  numeroLot: string,
  masseG: number,
  dateInventaireSerie: number,
): LigneTable {
  return ligneMouvement(
    identifiant,
    dateInventaireSerie,
    "ajustement d'inventaire",
    masseG,
    null,
    LIBELLE_REPRISE_HISTORIQUE,
    numeroLot,
  );
}
