// Annulation d'une sortie (D-19) portée sur TabMouvements.
// L'état annulé est dérivé du classeur, aucun état db (comme au cycle 1).
// Convention 06-D2 (provisoire) : « Annule le mouvement du jj/mm/aaaa ». La forme du cycle 1
// « Annule la sortie du … » reste reconnue (rectifications migrées).
import { ENTETES_V2 } from '../modele/colonnesV2';
import { dateUtcVersSerie } from '../dates/serie';
import { formaterDate } from '../dates/formater';
import type { SerieExcel, ValeurCellule } from '../modele/types';
import type { MouvementV2 } from '../modele/typesV2';
import { cleIdentifiant } from '../stock/identifiant';
import { arrondirCentieme } from './masse';

export type EtatAnnulation = 'annulable' | 'annulee' | 'rectification' | 'non_annulable';

/** Ce qui identifie un mouvement affiché : sa ligne et ce qu'elle porte (10.1 D-14). */
export type MouvementAffiche = Pick<
  MouvementV2,
  'ligne' | 'identifiant' | 'date' | 'typeMouvement' | 'porteSur' | 'masseG'
>;

export const TYPES_ANNULABLES = [
  'sortie chantier',
  'semis pépinière',
  'vente',
  'élimination',
] as const;

const RE_ANNULATION =
  /^Annule (?:la sortie|le mouvement) (?:du ([0-9]{2})\/([0-9]{2})\/([0-9]{4})|sans date)$/;

export function remarqueAnnulation(date: SerieExcel | null): string {
  const texte = formaterDate(date);
  return texte === null ? 'Annule le mouvement sans date' : `Annule le mouvement du ${texte}`;
}

export function estAnnulation(m: Pick<MouvementV2, 'masseG' | 'remarques'>): boolean {
  return m.masseG !== null && m.masseG < 0 && RE_ANNULATION.test((m.remarques ?? '').trim());
}

/** Date visée par la remarque d'une annulation : série, ou null (« sans date »). */
function dateVisee(remarque: string | null): SerieExcel | null {
  const m = RE_ANNULATION.exec((remarque ?? '').trim());
  if (!m || m[1] === undefined) return null;
  return dateUtcVersSerie(new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]))));
}

const porteSurDe = (m: MouvementAffiche): string => (m.porteSur ?? 'trié').toLowerCase();
const cleDe = (m: MouvementAffiche): string => cleIdentifiant(m.identifiant ?? '');
const typeDe = (m: MouvementAffiche): string => (m.typeMouvement ?? '').toLowerCase();

function estType(m: MouvementV2): boolean {
  return (TYPES_ANNULABLES as readonly string[]).includes(typeDe(m));
}

/**
 * La ligne porte-t-elle toujours ce mouvement ? Sinon l'annuler viserait un autre mouvement
 * (10.1 D-14). « Porte sur » compte : la masse serait remise au mauvais stock, brut ou trié.
 */
export function memeMouvement(a: MouvementAffiche, b: MouvementAffiche): boolean {
  const memeMasse =
    a.masseG === null || b.masseG === null
      ? a.masseG === b.masseG
      : Math.abs(a.masseG - b.masseG) < 1e-9;
  return (
    a.ligne === b.ligne &&
    cleDe(a) === cleDe(b) &&
    a.date === b.date &&
    typeDe(a) === typeDe(b) &&
    porteSurDe(a) === porteSurDe(b) &&
    memeMasse
  );
}

function peutEtreAnnule(m: MouvementV2): boolean {
  return m.masseG !== null && m.masseG > 0 && (m.identifiant ?? '') !== '' && estType(m);
}

export function marquerAnnulationsMouvements(
  mouvements: readonly MouvementV2[],
): ReadonlyMap<number, EtatAnnulation> {
  const etats = new Map<number, EtatAnnulation>();
  const positives: MouvementV2[] = [];
  const rectifications: MouvementV2[] = [];
  for (const m of mouvements) {
    if (estAnnulation(m)) {
      etats.set(m.ligne, 'rectification');
      rectifications.push(m);
    } else if (peutEtreAnnule(m)) {
      etats.set(m.ligne, 'annulable');
      positives.push(m);
    } else {
      etats.set(m.ligne, 'non_annulable');
    }
  }
  const tries = [...positives].sort((a, b) => a.ligne - b.ligne);
  const dejaPris = new Set<number>();
  for (const r of [...rectifications].sort((a, b) => a.ligne - b.ligne)) {
    const date = dateVisee(r.remarques);
    const cible = tries.find(
      (p) =>
        !dejaPris.has(p.ligne) &&
        cleDe(p) === cleDe(r) &&
        p.date === date &&
        Math.abs((p.masseG ?? 0) + (r.masseG ?? 0)) < 1e-9 &&
        porteSurDe(p) === porteSurDe(r),
    );
    if (cible) {
      dejaPris.add(cible.ligne);
      etats.set(cible.ligne, 'annulee');
    }
  }
  return etats;
}

export function construireAnnulation(
  m: MouvementV2,
  aujourdhui: SerieExcel,
): Record<string, ValeurCellule> {
  if (!peutEtreAnnule(m)) throw new Error('Mouvement non annulable.');
  const valeurs: Record<string, ValeurCellule> = {
    [ENTETES_V2.TabMouvements.identifiant]: { type: 'texte', valeur: m.identifiant as string },
    [ENTETES_V2.TabMouvements.date]: { type: 'date', serie: aujourdhui },
    [ENTETES_V2.TabMouvements.typeMouvement]: { type: 'texte', valeur: m.typeMouvement as string },
    [ENTETES_V2.TabMouvements.porteSur]: { type: 'texte', valeur: m.porteSur ?? 'trié' },
    [ENTETES_V2.TabMouvements.masse]: {
      type: 'nombre',
      valeur: arrondirCentieme(-(m.masseG as number)),
    },
  };
  if (m.destination !== null && m.destination !== '') {
    valeurs[ENTETES_V2.TabMouvements.destination] = { type: 'texte', valeur: m.destination };
  }
  valeurs[ENTETES_V2.TabMouvements.remarques] = {
    type: 'texte',
    valeur: remarqueAnnulation(m.date),
  };
  return valeurs;
}
