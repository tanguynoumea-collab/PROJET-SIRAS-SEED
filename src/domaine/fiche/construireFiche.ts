import type { Anomalie } from '../anomalies/detecterAnomalies';
import { LIBELLES_CATEGORIES, ORDRE_CATEGORIES } from '../anomalies/detecterAnomalies';
import { serieVersDateUtc } from '../dates/serie';
import type { Classeur, Lot, Sortie } from '../modele/types';
import type { IndexLots } from '../recherche/indexer';
import type { EtatAnnulation } from '../sorties/rectification';
import { marquerAnnulations } from '../sorties/rectification';
import type { StatutStock } from '../stock/stock';

export interface FicheLot {
  ligne: number;
  lot: Lot;
  etiquette: {
    code: string | null;
    numeroGroupe: string;
    espece: string | null;
    site: string | null;
    dateReception: string | null;
    masseTriee: string | null;
  };
  stock: StatutStock;
  libelleStock: string;
  motifStock: string | null;
  grainesDisponibles: number | null;
  aVerifierNegatif: boolean;
  sorties: {
    ligne: number;
    date: string | null;
    poidsG: number | null;
    destination: string | null;
    remarques: string | null;
    etat: EtatAnnulation;
  }[];
  totalSortiG: number;
  qualite: {
    dateComptage: string | null;
    grainesParGramme: number | null;
    dateGermination: string | null;
    tauxGerminationPct: number | null;
    jamaisCompte: boolean;
  };
  controles: { categorie: string; libelle: string; detail: string }[];
  numeroEnDouble: { nombre: number } | null;
}

const nombreFr = (n: number): string =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);

/** 'jj/mm/aaaa' en UTC. */
export function formaterDate(serie: number | null): string | null {
  if (serie == null) return null;
  const d = serieVersDateUtc(serie);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

export function anomaliesParLigne(anomalies: readonly Anomalie[]): ReadonlyMap<number, Anomalie[]> {
  const m = new Map<number, Anomalie[]>();
  for (const a of anomalies) {
    const l = m.get(a.ligneExcel);
    if (l) l.push(a);
    else m.set(a.ligneExcel, [a]);
  }
  return m;
}

function motifDe(s: StatutStock): string | null {
  if (s.type === 'inconnu') {
    if (s.motif === 'masse_origine_en_remarque') {
      return s.masseOrigineG != null
        ? `Masse triée d’origine ${nombreFr(s.masseOrigineG)} g notée en remarque, stock non suivi.`
        : 'Masse triée d’origine notée en remarque, stock non suivi.';
    }
    if (s.motif === 'masse_zero_sans_remarque')
      return 'Masse triée à 0 sans remarque, stock non suivi.';
    return 'Masse triée non renseignée.';
  }
  if (s.type === 'epuise') {
    if (s.motif === 'elimine') return 'Éliminé.';
    if (s.motif === 'entierement_fourni') return 'Entièrement fourni.';
    return 'Entièrement semé.';
  }
  return null;
}

const rangCategorie = (c: Anomalie['categorie']): number => ORDRE_CATEGORIES.indexOf(c);

export function construireFiche(
  classeur: Classeur,
  index: IndexLots,
  ligne: number,
  anomalies: ReadonlyMap<number, Anomalie[]>,
): FicheLot | null {
  const ll = index.parLigne.get(ligne);
  const lot = classeur.lots.find((l) => l.ligne === ligne);
  if (!ll || !lot) return null;
  const stock = ll.statut;
  const aVerifierNegatif = stock.type === 'connu' && stock.restantG < 0;
  const sortiesLot: readonly Sortie[] = index.sortiesParNumero.get(lot.numeroLot) ?? [];
  const etats = marquerAnnulations(sortiesLot);
  const sorties = [...sortiesLot]
    .sort((a, b) => {
      if (a.dateSortie === b.dateSortie) return a.ligne - b.ligne;
      if (a.dateSortie == null) return 1;
      if (b.dateSortie == null) return -1;
      return a.dateSortie - b.dateSortie;
    })
    .map((s) => ({
      ligne: s.ligne,
      date: formaterDate(s.dateSortie),
      poidsG: s.poidsFourniG,
      destination: s.destination,
      remarques: s.remarques,
      etat: etats.get(s.ligne) ?? 'non_annulable',
    }));
  let total = 0;
  for (const s of sortiesLot) if (s.poidsFourniG != null) total += s.poidsFourniG;
  const occurrences = index.occurrencesNumero.get(lot.numeroLot) ?? 1;
  const controles = [...(anomalies.get(ligne) ?? [])]
    .sort((a, b) => rangCategorie(a.categorie) - rangCategorie(b.categorie))
    .map((a) => ({
      categorie: a.categorie,
      libelle: LIBELLES_CATEGORIES[a.categorie],
      detail: a.detail,
    }));
  return {
    ligne,
    lot,
    etiquette: {
      code: ll.code,
      numeroGroupe: ll.numeroGroupe,
      espece: lot.espece,
      site: lot.lieuCollecte,
      dateReception: formaterDate(lot.dateReception),
      masseTriee: lot.masseTrieeG != null ? `${nombreFr(lot.masseTrieeG)} g` : null,
    },
    stock,
    libelleStock: ll.libelleStock,
    motifStock: aVerifierNegatif
      ? 'À vérifier : sorties supérieures à la masse triée.'
      : motifDe(stock),
    grainesDisponibles: stock.type === 'connu' ? stock.grainesDisponibles : null,
    aVerifierNegatif,
    sorties,
    totalSortiG: Math.round(total * 100) / 100,
    qualite: {
      dateComptage: formaterDate(lot.dateComptage),
      grainesParGramme: lot.grainesParGramme,
      dateGermination: formaterDate(lot.dateGermination),
      tauxGerminationPct:
        lot.tauxGermination == null ? null : Math.round(lot.tauxGermination * 10000) / 100,
      jamaisCompte: lot.dateComptage == null,
    },
    controles,
    numeroEnDouble: occurrences > 1 ? { nombre: occurrences } : null,
  };
}
