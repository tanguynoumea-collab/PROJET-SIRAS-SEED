// Fonctions communes aux commandes de migration (aucun code exécuté à l'import).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';
import { controlerV2, type RapportControle } from '../../src/domaine/migration/controle';
import { empreinteContenu } from '../../src/domaine/migration/contenu';
import type { PlanV2 } from '../../src/domaine/migration/planV2';
import {
  anomaliesV2Csv,
  anomaliesV2Markdown,
  ecartsCsv,
  rapportControleMarkdown,
} from '../../src/domaine/migration/rapports';
import type { AnomalieV2, SuiviMigration } from '../../src/domaine/migration/types';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';
import { lireTables } from '../../src/domaine/xlsx/tables';

export function sha256Fichier(chemin: string): string {
  return createHash('sha256').update(readFileSync(chemin)).digest('hex');
}

/**
 * Le dossier de sortie reçoit des valeurs réelles : hors du dépôt, c'est permis ; dans le dépôt, il doit
 * être ignoré par git (dépôt public). Aucun fichier n'est créé par cette vérification.
 */
export function verifierSortieAutorisee(racine: string, dossier: string): void {
  const absolu = resolve(dossier);
  const rel = relative(resolve(racine), absolu);
  const dansLeDepot = rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
  if (!dansLeDepot) return;
  const r = spawnSync('git', ['check-ignore', '-q', join(absolu, 'plan.json')], { cwd: racine });
  if (r.status !== 0) {
    throw new Error('Le dossier de sortie est suivi par git : refus (dépôt public).');
  }
}

export function ecrireRapportsAnomalies(
  dossier: string,
  source: string,
  plan: PlanV2,
  genereLe: string,
): void {
  const suivi = plan.suivi as SuiviMigration;
  const anomalies = plan.anomalies as AnomalieV2[];
  mkdirSync(dossier, { recursive: true });
  writeFileSync(
    join(dossier, 'RAPPORT_ANOMALIES_V2.md'),
    anomaliesV2Markdown(anomalies, {
      source: basename(source),
      lots: plan.source.lots,
      sorties: plan.source.sorties,
      genereLe,
      question24: suivi.question24,
    }),
    'utf8',
  );
  writeFileSync(join(dossier, 'anomalies-v2.csv'), anomaliesV2Csv(anomalies), 'utf8');
}

export async function executerControle(entree: {
  source: string;
  plan: PlanV2;
  classeur: string;
  dossier: string;
  condensat: string;
}): Promise<{ rapport: RapportControle; empreinte: { sha256: string; cellules: number } }> {
  const { source, plan, classeur, dossier, condensat } = entree;
  const classeurV1 = await lireClasseur(new Uint8Array(readFileSync(source)));
  const octetsV2 = new Uint8Array(readFileSync(classeur));
  const { tables, erreurs } = await lireTables(octetsV2);
  const rapport = controlerV2({ classeurV1, plan, tables, erreursCache: erreurs });
  const empreinte = await empreinteContenu(octetsV2);
  const genereLe = new Date().toLocaleDateString('fr-FR');

  mkdirSync(dossier, { recursive: true });
  writeFileSync(
    join(dossier, 'RAPPORT_CONTROLE.md'),
    rapportControleMarkdown(rapport, {
      source: basename(source),
      condensatPlan: condensat,
      empreinteContenu: empreinte.sha256,
      genereLe,
    }),
    'utf8',
  );
  writeFileSync(join(dossier, 'controle-ecarts.csv'), ecartsCsv(rapport), 'utf8');
  ecrireRapportsAnomalies(dossier, source, plan, genereLe);
  const json = {
    verdict: rapport.verdict,
    comptes: rapport.comptes,
    masses: rapport.masses,
    ecarts: {
      parite: rapport.parite.length,
      plan: rapport.ecartsPlan.length,
      lots: rapport.ecartsLots.length,
      lotsNonExpliques: rapport.ecartsLots.filter((e) => !e.explique).length,
      cellulesEnErreur: rapport.erreursCache.length,
    },
    condensatPlan: condensat,
    empreinteContenu: empreinte.sha256,
    cellules: empreinte.cellules,
  };
  writeFileSync(join(dossier, 'controle.json'), `${JSON.stringify(json, null, 2)}\n`, 'utf8');
  return { rapport, empreinte };
}

export function afficherResume(
  rapport: RapportControle,
  condensat: string,
  empreinte: { sha256: string; cellules: number },
): void {
  console.log(
    `Lots : ${rapport.comptes.lotsV1} -> ${rapport.comptes.lotsV2}. Mouvements : ${rapport.comptes.mouvementsV2} (attendus ${rapport.comptes.mouvementsAttendus}). Tests : ${rapport.comptes.testsV2}.`,
  );
  console.log(
    `Parité : ${rapport.parite.length} écart(s). Écarts au plan : ${rapport.ecartsPlan.length}. Écarts de restant : ${rapport.ecartsLots.length} (non expliqués : ${rapport.ecartsLots.filter((e) => !e.explique).length}). Cellules en erreur : ${rapport.erreursCache.length}.`,
  );
  console.log(`Condensat du plan : ${condensat}`);
  console.log(`Empreinte de contenu : ${empreinte.sha256} (${empreinte.cellules} cellules)`);
  console.log(rapport.verdict.ok ? 'Verdict : POSITIF' : 'Verdict : ÉCHEC');
  for (const m of rapport.verdict.motifs) console.log(`  - ${m}`);
}
