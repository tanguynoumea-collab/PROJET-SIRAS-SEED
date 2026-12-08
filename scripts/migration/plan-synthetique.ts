// Plan de migration v2 100 % fictif, tiré de la table de vérité (src/domaine/stock/verite.json).
// Sert à fabriquer la fixture tests/fixtures/v2/mini-v2.xlsx. Régénération de la fixture :
//   npx tsx scripts/migration/plan-synthetique.ts
//   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/migration/construire-v2.ps1 `
//     -Plan tests/fixtures/v2/plan-mini-v2.json -Sortie tests/fixtures/v2/mini-v2.xlsx `
//     -Journal donnees/migration/fixture/journal-mini-v2.json -Ecraser
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { LIGNES_MIN, SPEC_V2, tableV2, type TableV2 } from '../../src/domaine/modele/colonnesV2';
import { instructionsV2 } from '../../src/domaine/modele/instructionsV2';
import { MARQUEUR_MIGRATION_V2 } from '../../src/domaine/migration/marqueur';
import {
  canonique,
  schemaPlanV2,
  verifierPlanContreSpec,
  type PlanV2,
  type ValeurPlan,
} from '../../src/domaine/migration/planV2';
import { MOTIFS_CLOTURE } from '../../src/domaine/stock/valeursV2';

interface Verite {
  lots: {
    identifiant: string;
    masseBruteG: number | null;
    masseTrieeG: number | null;
    cloture: string | null;
    clotureAnnulee: number | null;
  }[];
  mouvements: {
    identifiant: string;
    date: number | null;
    type: string;
    porteSur: string;
    masseG: number | null;
  }[];
  tests: {
    identifiant: string;
    date: number | null;
    type: string;
    grainesParGramme: number | null;
    tauxGermination: number | null;
  }[];
}

const cheminVerite = resolve('src/domaine/stock/verite.json');
const texteVerite = readFileSync(cheminVerite, 'utf8');
const verite = JSON.parse(texteVerite) as Verite;

type Colonnes = Record<string, ValeurPlan[]>;
type Ligne = Record<string, ValeurPlan>;

function table(nom: string, lignes: Ligne[]): PlanV2['tables'][string] {
  const t: TableV2 = tableV2(nom);
  const colonnes: Colonnes = {};
  for (const c of t.colonnes) {
    if (c.role !== 'saisie') continue;
    colonnes[c.entete] = lignes.map((l) => l[c.entete] ?? null);
  }
  const min = LIGNES_MIN[nom as keyof typeof LIGNES_MIN];
  return {
    lignes: lignes.length,
    preformatees: t.preformatee && min !== undefined ? min : Math.max(1, lignes.length),
    colonnes,
  };
}

const complets: Ligne[] = [1, 2, 3].map((i) => ({
  Identifiant: `TST-26020${i}`,
  'Numéro de lot': `26020${i}`,
  Espèce: 'Genre-test alpha',
  'Date de réception': 46000,
  Commune: 'Commune Test 1',
  Site: 'Site Test A',
  Client: 'Client Test X',
  'Second client ou programme': 'Programme Test Y',
  Collecteur: 'Collecteur Test',
  'Masse brute (g)': 200 + i,
  'Masse triée (g)': 150 + i,
  'Date de tri': 46005,
  'Nombre de sacs': 2,
  'Lieu de stockage': 'Armoire Test',
  'Ancien numéro (autre organisme)': 'ORG-TEST-1',
  Remarques: 'remarque fictive',
}));
complets[1] = {
  ...complets[1]!,
  Clôture: 'Éliminé',
  'Motif de clôture': MOTIFS_CLOTURE[0],
  'Date de clôture': 46100,
};
complets[2] = { ...complets[2]!, Clôture: 'Fusionné', 'Fusionné dans': 'TST-260201' };

const lotsVerite: Ligne[] = verite.lots.map((l) => ({
  Identifiant: l.identifiant,
  'Masse brute (g)': l.masseBruteG,
  'Masse triée (g)': l.masseTrieeG,
  Clôture: l.cloture,
  'Clôture annulée': l.clotureAnnulee,
}));
const lots = [...lotsVerite, ...complets];

const mouvements: Ligne[] = verite.mouvements.map((m) => ({
  Identifiant: m.identifiant,
  Date: m.date,
  'Type de mouvement': m.type,
  'Porte sur': m.porteSur,
  'Masse (g)': m.masseG,
  'Numéro de lot v1': null,
}));

const tests: Ligne[] = verite.tests.map((t) => ({
  Identifiant: t.identifiant,
  Date: t.date,
  Type: t.type,
  'Graines par gramme': t.grainesParGramme,
  'Taux de germination': t.tauxGermination,
  Source: 'verite',
}));

function liste(nom: string, valeurs: readonly string[]): Ligne[] {
  const entete = tableV2(nom).colonnes[0]!.entete;
  return valeurs.map((v) => ({ [entete]: v }));
}

const tables: PlanV2['tables'] = {};
const ajouter = (nom: string, lignes: Ligne[]): void => {
  tables[nom] = table(nom, lignes);
};
ajouter('TabStock', lots);
ajouter('TabMouvements', mouvements);
ajouter('TabTests', tests);
ajouter('TabEspeces', [
  { Code: 'GTA', Espèce: 'Genre-test alpha' },
  { Code: 'GTB', Espèce: 'Genre-test beta' },
]);
ajouter('TabSites', [
  { Commune: 'Commune Test 1', Site: 'Site Test A', 'Altitude (m)': 120 },
  { Commune: 'Commune Test 2', Site: 'Site Test B' },
]);
ajouter('TabCommunes', liste('TabCommunes', ['Commune Test 1', 'Commune Test 2']));
ajouter('TabClients', liste('TabClients', ['Client Test X', 'Client Test Z']));
ajouter('TabCollecteurs', liste('TabCollecteurs', ['Collecteur Test']));
ajouter('TabLieuxStockage', liste('TabLieuxStockage', ['Armoire Test', 'Chambre Test']));
ajouter('TabDestinations', liste('TabDestinations', ['Chantier Test 1']));
for (const nom of [
  'TabTypesMouvement',
  'TabPorteSur',
  'TabClotures',
  'TabMotifs',
  'TabTypesTest',
]) {
  ajouter(
    nom,
    liste(nom, tableV2(nom).valeursFixes ?? (nom === 'TabMotifs' ? MOTIFS_CLOTURE : [])),
  );
}
ajouter(
  'TabRepriseV1',
  lots.map((l, i) => ({
    Identifiant: l['Identifiant']!,
    'Ligne v1': i + 2,
    'Remarque originale': 'remarque v1 fictive',
  })),
);

const plan: PlanV2 = {
  format: 'siras-plan-v2',
  version: 1,
  marqueur: MARQUEUR_MIGRATION_V2,
  source: {
    sha256: createHash('sha256').update(texteVerite).digest('hex'),
    lots: 29,
    sorties: 0,
  },
  spec: SPEC_V2,
  instructions: instructionsV2(SPEC_V2),
  tables,
  suivi: null,
  anomalies: [],
};

schemaPlanV2.parse(JSON.parse(canonique(plan)));
const erreurs = verifierPlanContreSpec(plan);
if (erreurs.length > 0) {
  console.error(erreurs.join('\n'));
  process.exit(1);
}
const sortie = resolve('tests/fixtures/v2/plan-mini-v2.json');
mkdirSync(dirname(sortie), { recursive: true });
writeFileSync(sortie, canonique(plan) + '\n', 'utf8');
console.log(`Plan synthétique écrit : ${sortie}`);
