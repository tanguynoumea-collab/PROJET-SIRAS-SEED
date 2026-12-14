// Contrat du plan de migration JSON (zod) et vérification contre la spécification v2.
import { z } from 'zod';
import { LIGNES_MIN, SPEC_V2, colonnesSaisie, type SpecV2, ENTETES_V2 } from '../modele/colonnesV2';
import { cleIdentifiant, verifierIdentifiant } from '../stock/identifiant';
import { MARQUEUR_MIGRATION_V2 } from './marqueur';

export type ValeurPlan = string | number | null;

export const schemaDonneesTable = z.object({
  lignes: z.number().int().min(0),
  preformatees: z.number().int().min(1),
  colonnes: z.record(z.string(), z.array(z.union([z.string(), z.number(), z.null()]))),
});

export const schemaPlanV2 = z.object({
  format: z.literal('siras-plan-v2'),
  version: z.literal(1),
  marqueur: z.literal(MARQUEUR_MIGRATION_V2),
  source: z.object({
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    lots: z.number().int().min(0),
    sorties: z.number().int().min(0),
  }),
  spec: z.unknown(),
  instructions: z.array(z.string()),
  tables: z.record(z.string(), schemaDonneesTable),
  suivi: z.unknown(),
  anomalies: z.array(z.unknown()),
});

export type PlanV2 = z.infer<typeof schemaPlanV2>;

/** Sérialisation canonique : clés d'objet triées récursivement (ordre des tableaux conservé), sans indentation. */
export function canonique(valeur: unknown): string {
  return JSON.stringify(trier(valeur));
}

function trier(valeur: unknown): unknown {
  if (Array.isArray(valeur)) return valeur.map(trier);
  if (valeur !== null && typeof valeur === 'object') {
    const sortie: Record<string, unknown> = {};
    for (const cle of Object.keys(valeur).sort()) {
      sortie[cle] = trier((valeur as Record<string, unknown>)[cle]);
    }
    return sortie;
  }
  return valeur;
}

export function verifierPlanContreSpec(plan: PlanV2, spec: SpecV2 = SPEC_V2): string[] {
  const erreurs: string[] = [];
  if (canonique(plan.spec) !== canonique(spec)) {
    erreurs.push('La spécification embarquée dans le plan diffère de la spécification v2.');
  }
  const connues = new Set(spec.tables.map((t) => t.nom));
  for (const nom of Object.keys(plan.tables)) {
    if (!connues.has(nom)) erreurs.push(`Tableau ${nom} : absent de la spécification.`);
  }
  for (const table of spec.tables) {
    const donnees = plan.tables[table.nom];
    if (donnees === undefined) {
      erreurs.push(`Tableau ${table.nom} : absent du plan.`);
      continue;
    }
    const saisie = colonnesSaisie(table);
    const attendues = new Set(saisie.map((c) => c.entete));
    for (const e of attendues) {
      if (!(e in donnees.colonnes)) erreurs.push(`${table.nom}, colonne « ${e} » : manquante.`);
    }
    for (const e of Object.keys(donnees.colonnes)) {
      if (!attendues.has(e)) erreurs.push(`${table.nom}, colonne « ${e} » : en trop.`);
    }
    if (table.preformatee) {
      const min = LIGNES_MIN[table.nom as keyof typeof LIGNES_MIN] ?? 1;
      if (donnees.preformatees < min || donnees.preformatees < donnees.lignes) {
        erreurs.push(
          `${table.nom} : ${donnees.preformatees} lignes préformatées, au moins ${Math.max(min, donnees.lignes)} sont exigées.`,
        );
      }
    } else if (donnees.preformatees !== Math.max(1, donnees.lignes)) {
      erreurs.push(
        `${table.nom} : ${donnees.preformatees} lignes préformatées, ${Math.max(1, donnees.lignes)} sont exigées.`,
      );
    }
    for (const c of saisie) {
      const valeurs = donnees.colonnes[c.entete];
      if (valeurs === undefined) continue;
      if (valeurs.length !== donnees.lignes) {
        erreurs.push(
          `${table.nom}, colonne « ${c.entete} » : ${valeurs.length} valeurs pour ${donnees.lignes} lignes.`,
        );
        continue;
      }
      const attendu = c.format === 'texte' ? 'string' : 'number';
      valeurs.forEach((v, i) => {
        if (v === null || typeof v === attendu) return;
        erreurs.push(
          `${table.nom}, colonne « ${c.entete} », ligne ${i + 1} : ${
            attendu === 'string' ? 'un texte' : 'un nombre'
          } est attendu.`,
        );
      });
    }
    if (table.nom === 'TabStock')
      verifierIdentifiants(donnees.colonnes[ENTETES_V2.TabStock.identifiant], erreurs);
  }
  return erreurs;
}

function verifierIdentifiants(valeurs: ValeurPlan[] | undefined, erreurs: string[]): void {
  if (valeurs === undefined) return;
  const vus = new Set<string>();
  valeurs.forEach((v, i) => {
    const ligne = i + 1;
    if (typeof v !== 'string') {
      erreurs.push(`TabStock, colonne « Identifiant », ligne ${ligne} : un identifiant est exigé.`);
      return;
    }
    const verdict = verifierIdentifiant(v);
    if (!verdict.valide) {
      erreurs.push(
        `TabStock, colonne « Identifiant », ligne ${ligne} : identifiant invalide (${verdict.raison}).`,
      );
      return;
    }
    const cle = cleIdentifiant(v);
    if (vus.has(cle)) {
      erreurs.push(`TabStock, colonne « Identifiant », ligne ${ligne} : identifiant en double.`);
    }
    vus.add(cle);
  });
}
