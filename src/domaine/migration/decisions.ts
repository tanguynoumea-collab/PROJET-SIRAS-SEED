// Fichier de décisions de la migration (D-07) : tranche ce que les règles ne tranchent pas, rejouable.
import { z } from 'zod';
import { serieDepuisIso } from '../dates/serie';
import type { SerieExcel } from '../modele/types';
import { cleIdentifiant, verifierIdentifiant } from '../stock/identifiant';
import { CLOTURES, MOTIFS_CLOTURE, TYPES_MOUVEMENT } from '../stock/valeursV2';

export type CodeErreurDecisions = 'json_invalide' | 'schema_invalide' | 'decision_en_double';

export class ErreurDecisions extends Error {
  constructor(
    readonly code: CodeErreurDecisions,
    message: string,
  ) {
    super(message);
    this.name = 'ErreurDecisions';
  }
}

/**
 * `ligneV1` : ligne du classeur v1 visée. `numeroLot` sert de garde : la transformation refusera une décision
 * dont la ligne ne porte plus ce numéro, ce qui protège le rejeu sur l'inventaire à jour.
 */
const ligneEtNumero = { ligneV1: z.number().int().min(2), numeroLot: z.string().min(1) };

const identifiantValide = z.string().superRefine((id, ctx) => {
  const v = verifierIdentifiant(id);
  if (!v.valide) ctx.addIssue({ code: 'custom', message: `identifiant invalide (${v.raison})` });
});

export const schemaDecisions = z.strictObject({
  version: z.literal(1),
  /** Date d'inventaire, 'AAAA-MM-JJ' : date des ajustements de reprise. */
  dateInventaire: z.string().refine((s) => serieDepuisIso(s) !== null, {
    message: 'dateInventaire doit être une date valide AAAA-MM-JJ',
  }),
  /**
   * Question 24, consignée au rapport : les deux colonnes sont gardées dans tous les cas
   * (décision de Tanguy).
   */
  question24: z.enum(['en_attente', 'programme', 'second_client']).default('en_attente'),
  /** Identifiant complet tranché pour une ligne v1 (doublons ou valeurs invalides). */
  identifiants: z
    .array(z.strictObject({ ...ligneEtNumero, identifiant: identifiantValide }))
    .default([]),
  /** Masse triée inconnue : valeur et clôture éventuelle tranchées. */
  massesInconnues: z
    .array(
      z.strictObject({
        ...ligneEtNumero,
        masseTrieeG: z.number().min(0).nullable(),
        cloture: z.enum(CLOTURES).nullable().default(null),
        motif: z.enum(MOTIFS_CLOTURE).nullable().default(null),
      }),
    )
    .default([]),
  /** Sortie : reclassement du type de mouvement et/ou rattachement à un identifiant. */
  sorties: z
    .array(
      z.strictObject({
        ...ligneEtNumero,
        type: z.enum(TYPES_MOUVEMENT).optional(),
        identifiant: identifiantValide.optional(),
      }),
    )
    .default([]),
  /** Découpage d'un lieu v1 en commune et site. */
  lieux: z
    .array(
      z.strictObject({
        valeurV1: z.string().min(1),
        commune: z.string().min(1),
        site: z.string().min(1).nullable(),
      }),
    )
    .default([]),
});

export type Decisions = z.infer<typeof schemaDecisions> & { dateInventaireSerie: SerieExcel };

function chercherDoublon<T>(liste: readonly T[], cle: (t: T) => string): string | null {
  const vus = new Set<string>();
  for (const e of liste) {
    const k = cle(e);
    if (vus.has(k)) return k;
    vus.add(k);
  }
  return null;
}

export function chargerDecisions(texte: string): Decisions {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    throw new ErreurDecisions('json_invalide', "Le fichier de décisions n'est pas un JSON valide.");
  }
  const r = schemaDecisions.safeParse(brut);
  if (!r.success) {
    const detail = r.error.issues
      .map((i) => `${i.path.join('.') || '(racine)'} : ${i.message}`)
      .join(' ; ');
    throw new ErreurDecisions('schema_invalide', `Fichier de décisions invalide : ${detail}`);
  }
  const d = r.data;
  const controles: [string, string | null][] = [
    ['identifiants (ligne)', chercherDoublon(d.identifiants, (e) => String(e.ligneV1))],
    [
      'identifiants (valeur)',
      chercherDoublon(d.identifiants, (e) => cleIdentifiant(e.identifiant)),
    ],
    ['massesInconnues (ligne)', chercherDoublon(d.massesInconnues, (e) => String(e.ligneV1))],
    ['sorties (ligne)', chercherDoublon(d.sorties, (e) => String(e.ligneV1))],
    ['lieux (valeur)', chercherDoublon(d.lieux, (e) => e.valeurV1)],
  ];
  for (const [nom, cle] of controles) {
    if (cle !== null) {
      throw new ErreurDecisions('decision_en_double', `Décision en double dans ${nom} : ${cle}`);
    }
  }
  const serie = serieDepuisIso(d.dateInventaire);
  if (serie === null) throw new ErreurDecisions('schema_invalide', 'dateInventaire invalide.');
  return { ...d, dateInventaireSerie: serie };
}
