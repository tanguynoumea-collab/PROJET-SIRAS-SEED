// Couverture locale des Remarques v1 : ne produit que des formes (lettres -> a, chiffres -> 9) et des comptes.
// Usage : npx tsx scripts/migration/couverture-remarques.ts [--source <classeur>] [--sortie donnees/migration/<fichier>.json]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { formeRemarque, lireRemarque } from '../../src/domaine/migration/remarques';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';

function argument(nom: string, defaut: string): string {
  const i = process.argv.indexOf(nom);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  return v ?? defaut;
}

const source = argument('--source', 'donnees/prepare/Stock_graines_base_v1.xlsx');
const sortie = resolve(argument('--sortie', 'donnees/migration/couverture-remarques.json'));
const dossierAutorise = resolve('donnees/migration') + sep;

if (!sortie.startsWith(dossierAutorise)) {
  console.error('Sortie refusée : le fichier doit être écrit sous donnees/migration/.');
  process.exit(2);
}
if (!existsSync(source)) {
  console.error(`Classeur source introuvable : ${source}`);
  process.exit(2);
}

const classeur = await lireClasseur(new Uint8Array(readFileSync(source)));
const contexte = { lieuxStockage: classeur.listes.lieuxStockage };

let remarques = 0;
let avecFragment = 0;
let alertes = 0;
let restesNonVides = 0;
const parMotif: Record<string, number> = {};
const clotures: Record<string, number> = {};
const formes = new Map<string, number>();

for (const lot of classeur.lots) {
  if (lot.remarques == null || lot.remarques.trim() === '') continue;
  remarques++;
  const l = lireRemarque(lot.remarques, contexte);
  if (l.fragments.length > 0) avecFragment++;
  alertes += l.alertes.length;
  for (const f of l.fragments) {
    parMotif[f.motif] = (parMotif[f.motif] ?? 0) + 1;
    if (f.valeur.type === 'cloture')
      clotures[f.valeur.cloture] = (clotures[f.valeur.cloture] ?? 0) + 1;
  }
  if (l.reste !== null) {
    restesNonVides++;
    const forme = formeRemarque(l.reste);
    formes.set(forme, (formes.get(forme) ?? 0) + 1);
  }
}

const formesTriees = [...formes.entries()]
  .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  .slice(0, 40)
  .map(([forme, nombre]) => ({ forme, nombre }));

const resultat = {
  remarques,
  remarquesAvecFragment: avecFragment,
  fragmentsParMotif: parMotif,
  cloturesParValeur: clotures,
  alertes,
  restesNonVides,
  formesDesRestes: formesTriees,
};

mkdirSync(dirname(sortie), { recursive: true });
writeFileSync(sortie, JSON.stringify(resultat, null, 2), 'utf8');
console.log(
  `Remarques : ${remarques} ; avec fragment : ${avecFragment} ; alertes : ${alertes} ; restes non vides : ${restesNonVides}`,
);
console.log(`Fragments par motif : ${JSON.stringify(parMotif)}`);
console.log(`Clôtures : ${JSON.stringify(clotures)}`);
console.log(`Formes distinctes de restes : ${formes.size}. Fichier écrit : ${sortie}`);
