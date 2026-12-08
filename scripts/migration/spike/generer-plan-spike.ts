// Spike 05-01 : plan JSON synthétique (aucune donnée réelle), déterministe, par colonnes.
// Usage : npx tsx scripts/migration/spike/generer-plan-spike.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';

const racine = resolve(import.meta.dirname, '..', '..', '..');
const dossier = resolve(racine, 'donnees', 'migration', 'spike');
const cible = resolve(dossier, 'plan-spike.json');
if (!cible.startsWith(dossier + sep)) throw new Error('Écriture hors de donnees/migration/spike/');

let x = 20261203;
function alea(): number {
  x = (1103515245 * x + 12345) % 2 ** 31;
  return x / 2 ** 31;
}
const entier = (a: number, b: number): number => a + Math.floor(alea() * (b - a + 1));
const arrondi3 = (v: number): number => Math.round(v * 1000) / 1000;

const NB_LOTS = 2801;
const ids: string[] = [];
const brute: (number | null)[] = [];
const triee: (number | null)[] = [];
const cloture: (string | null)[] = [];
const annulee: (number | null)[] = [];
const remarques: (string | null)[] = [];
const remplissage =
  'Lot synthetique du spike, remarque de remplissage pour atteindre le poids reel. ';
for (let i = 0; i < NB_LOTS; i++) {
  ids.push('SPK-' + String(i + 1).padStart(6, '0'));
  brute.push(alea() < 0.03 ? null : arrondi3(50 + alea() * 4000));
  const r = alea();
  triee.push(r < 0.1 ? null : r < 0.13 ? 0 : arrondi3(20 + alea() * 3000));
  const c = alea();
  cloture.push(c < 0.025 ? 'Éliminé' : c < 0.05 ? 'Introuvable' : null);
  annulee.push(alea() < 0.01 ? 46100 : null);
  remarques.push(remplissage.repeat(26) + String(i));
}

const NB_MOUV = 2000;
const mIds: string[] = [];
const mDates: number[] = [];
const mTypes: string[] = [];
const mPorte: string[] = [];
const mMasse: number[] = [];
const types = [
  'sortie chantier',
  'semis pépinière',
  'vente',
  'élimination',
  "ajustement d'inventaire",
  'fusion sortie',
];
for (let i = 0; i < NB_MOUV; i++) {
  let id = ids[entier(0, NB_LOTS - 1)] as string;
  if (alea() < 0.02) id = id.toLowerCase();
  mIds.push(id);
  mDates.push(entier(45000, 46300));
  if (alea() < 0.05) {
    mTypes.push('fusion entrée');
    mMasse.push(-arrondi3(1 + alea() * 200));
  } else {
    mTypes.push(types[entier(0, types.length - 1)] as string);
    mMasse.push(arrondi3(1 + alea() * 300));
  }
  mPorte.push(alea() < 0.1 ? 'brut' : 'trié');
}

const NB_TESTS = 300;
const tIds: string[] = [];
const tDates: (number | null)[] = [];
const tTypes: string[] = [];
const tGpg: (number | null)[] = [];
const tTaux: (number | null)[] = [];
for (let i = 0; i < NB_TESTS; i++) {
  const id = ids[entier(0, 400)] as string;
  const comptage = alea() < 0.6;
  tIds.push(id);
  tTypes.push(comptage ? 'comptage' : 'germination');
  let date: number | null = alea() < 0.05 ? null : entier(45000, 46300);
  if (i > 0 && alea() < 0.03) {
    // ex æquo de date pour un même lot
    tIds[i] = tIds[i - 1] as string;
    tTypes[i] = tTypes[i - 1] as string;
    date = tDates[i - 1] ?? date;
  }
  tDates.push(date);
  tGpg.push(tTypes[i] === 'comptage' ? arrondi3(5 + alea() * 500) : null);
  tTaux.push(tTypes[i] === 'germination' ? (alea() < 0.1 ? 0 : arrondi3(alea())) : null);
}

const sondes = [
  '0123',
  '=1+1',
  '260203',
  '1E3',
  '-5 sacs',
  '+3',
  '@x',
  'TRUE',
  '12:30',
  'ligne un\nligne deux',
  '  espaces de bord  ',
];
const arrondis = [0.0005, 0.0015, 2.0005, -2.0005, 1.2345, -0.0005, 0.1 + 0.2, 10 - 3.3 - 6.7];

const plan = {
  lots: {
    Identifiant: ids,
    'Masse brute (g)': brute,
    'Masse triée (g)': triee,
    Clôture: cloture,
    'Clôture annulée': annulee,
    Remarques: remarques,
  },
  mouvements: {
    Identifiant: mIds,
    Date: mDates,
    'Type de mouvement': mTypes,
    'Porte sur': mPorte,
    'Masse (g)': mMasse,
  },
  tests: {
    Identifiant: tIds,
    Date: tDates,
    Type: tTypes,
    'Graines par gramme': tGpg,
    'Taux de germination': tTaux,
  },
  sondes,
  arrondis,
};

mkdirSync(dirname(cible), { recursive: true });
const texte = JSON.stringify(plan);
writeFileSync(cible, texte, 'utf8');
console.log(`plan-spike.json : ${Buffer.byteLength(texte)} octets`);
