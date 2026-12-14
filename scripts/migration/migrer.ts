// Migration v1 vers v2 (MIGR-01) : commande unique et rejouable.
// Usage : npx tsx scripts/migration/migrer.ts [--source <v1.xlsx>] [--decisions <decisions.json>]
//         [--sortie <dossier>] [--nom <v2.xlsx>] [--plan-seulement] [--remplacer-references]
// La sortie par défaut (donnees/migration) contient des références protégées : elle est refusée
// sans --remplacer-references. Passez un --sortie explicite pour tout autre usage.
// Codes de sortie : 0 succès, 1 échec (construction, contrôle ou source modifiée), 2 refus.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErreurDecisions, chargerDecisions } from '../../src/domaine/migration/decisions';
import {
  condensatPlan,
  construirePlan,
  ErreurMigration,
  serialiserPlan,
} from '../../src/domaine/migration/plan';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';
import { recouvreReference } from './rejeu';
import {
  afficherResume,
  ecrireRapportsAnomalies,
  executerControle,
  sha256Fichier,
  verifierSortieAutorisee,
} from './commun';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function argument(nom: string, defaut: string): string {
  const i = process.argv.indexOf(nom);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  return v ?? defaut;
}

function refuser(message: string): never {
  console.error(`Refus : ${message}`);
  process.exit(2);
}

const source = resolve(argument('--source', 'donnees/prepare/Stock_graines_base_v1.xlsx'));
const decisionsChemin = resolve(argument('--decisions', 'donnees/migration/decisions.json'));
const dossier = resolve(argument('--sortie', 'donnees/migration'));
const nom = argument('--nom', 'Stock_graines_v2.xlsx');
const planSeulement = process.argv.includes('--plan-seulement');

try {
  verifierSortieAutorisee(racine, dossier);
} catch (e) {
  refuser(e instanceof Error ? e.message : String(e));
}
if (!process.argv.includes('--remplacer-references')) {
  for (const f of [
    'plan.json',
    nom,
    'controle.json',
    'construction.json',
    'RAPPORT_ANOMALIES_V2.md',
    'anomalies-v2.csv',
  ]) {
    const fichier = join(dossier, f);
    if (recouvreReference(racine, fichier) !== null) {
      refuser(
        `${fichier} recouvre une référence protégée (option --remplacer-references pour les régénérer exprès).`,
      );
    }
  }
}
if (!existsSync(source)) refuser(`source introuvable : ${source}`);
if (!existsSync(decisionsChemin)) {
  refuser('La migration refuse de tourner sans fichier de décisions (D-07).');
}

let decisions;
try {
  decisions = chargerDecisions(readFileSync(decisionsChemin, 'utf8'));
} catch (e) {
  if (e instanceof ErreurDecisions) refuser(`décisions invalides : ${e.message}`);
  throw e;
}

const shaAvant = sha256Fichier(source);
const classeurV1 = await lireClasseur(new Uint8Array(readFileSync(source)));
let plan;
try {
  plan = construirePlan(classeurV1, decisions, { sourceSha256: shaAvant });
} catch (e) {
  if (e instanceof ErreurMigration) refuser(e.message);
  throw e;
}
const texte = serialiserPlan(plan);
const condensat = condensatPlan(texte);
mkdirSync(dossier, { recursive: true });
const cheminPlan = join(dossier, 'plan.json');
writeFileSync(cheminPlan, texte, 'utf8');
console.log(
  `Plan écrit : ${plan.source.lots} lots, ${plan.source.sorties} sorties, ${plan.anomalies.length} anomalie(s).`,
);
console.log(`Condensat du plan : ${condensat}`);
ecrireRapportsAnomalies(dossier, source, plan, new Date().toLocaleDateString('fr-FR'));

if (planSeulement) process.exit(0);

const cheminXlsx = join(dossier, nom);
const construction = spawnSync(
  'powershell',
  [
    '-NoProfile',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    join(racine, 'scripts', 'migration', 'construire-v2.ps1'),
    '-Plan',
    cheminPlan,
    '-Sortie',
    cheminXlsx,
    '-Journal',
    join(dossier, 'construction.json'),
    '-Ecraser',
  ],
  { stdio: 'inherit' },
);
if (construction.status !== 0) {
  console.error(`La construction du classeur v2 a échoué (code ${String(construction.status)}).`);
  process.exit(1);
}

const { rapport, empreinte } = await executerControle({
  source,
  plan,
  classeur: cheminXlsx,
  dossier,
  condensat,
});
if (sha256Fichier(source) !== shaAvant) {
  console.error('La source a été modifiée : échec.');
  process.exit(1);
}
afficherResume(rapport, condensat, empreinte);
process.exit(rapport.verdict.ok ? 0 : 1);
