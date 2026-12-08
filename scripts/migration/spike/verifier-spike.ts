// Spike 05-01 : contrôles du fichier spike-v2.xlsx (XML, cellules vides stylées, parité TS/Excel, arrondis,
// sondes de texte, prototype d'écriture JSZip, mesures de lecture, fullCalcOnLoad).
// Usage : npx tsx scripts/migration/spike/verifier-spike.ts   (code 1 si un critère bloquant échoue)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CellObject, WorkSheet } from 'xlsx';
import { comparerParties } from '../../../src/domaine/xlsx/integrite';
import { poserFullCalc } from '../../../src/domaine/xlsx/fullCalc';
import {
  lireTexte,
  ouvrirClasseur,
  regenererClasseur,
  type ZipClasseur,
} from '../../../src/domaine/xlsx/zip';

const racine = resolve(import.meta.dirname, '..', '..', '..');
const dossier = resolve(racine, 'donnees', 'migration', 'spike');
const fichier = resolve(dossier, 'spike-v2.xlsx');
const planChemin = resolve(dossier, 'plan-spike.json');

type Valeur = string | number | null;
const blocages: string[] = [];
const bloquer = (condition: boolean, message: string): void => {
  if (condition) blocages.push(message);
};

/** Arrondi « loin de zéro » comme ROUND d'Excel, robuste aux demi-décimales binaires. */
function arrondi(x: number, n: number): number {
  const signe = x < 0 ? -1 : 1;
  const r = (signe * Math.round(Number((Math.abs(x) * 10 ** n).toPrecision(15)))) / 10 ** n;
  return r === 0 ? 0 : r;
}

function normaliser(c: CellObject | undefined): Valeur {
  if (c === undefined || c.v === undefined || c.v === null || c.v === '') return null;
  if (typeof c.v === 'number' || typeof c.v === 'string') return c.v;
  return String(c.v);
}

function cheminsFeuilles(zip: ZipClasseur): Map<string, string> {
  const wb = lireTexte(zip, 'xl/workbook.xml');
  const rels = lireTexte(zip, 'xl/_rels/workbook.xml.rels');
  const cibles = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(m[0])?.[1];
    const cible = /\bTarget="([^"]+)"/.exec(m[0])?.[1];
    if (id !== undefined && cible !== undefined) cibles.set(id, cible);
  }
  const res = new Map<string, string>();
  for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const nom = /\bname="([^"]+)"/.exec(m[0])?.[1];
    const rid = /\br:id="([^"]+)"/.exec(m[0])?.[1];
    const cible = rid === undefined ? undefined : cibles.get(rid);
    if (nom !== undefined && cible !== undefined) {
      res.set(nom, cible.startsWith('/') ? cible.slice(1) : 'xl/' + cible);
    }
  }
  return res;
}

function lettres(i: number): string {
  return String.fromCharCode(65 + i);
}

async function main(): Promise<void> {
  const octets = new Uint8Array(readFileSync(fichier));
  const plan = JSON.parse(readFileSync(planChemin, 'utf8')) as {
    sondes: string[];
    arrondis: number[];
  };
  const zip = await ouvrirClasseur(octets);
  const feuilles = cheminsFeuilles(zip);
  const rapport: Record<string, unknown> = { tailleOctets: octets.length };

  // --- XML ---
  const wbXml = lireTexte(zip, 'xl/workbook.xml');
  const xml: Record<string, unknown> = {};
  let nbErreurs = 0;
  let nbPartagees = 0;
  let partageesHorsTableau = 0;
  let nbXludf = (wbXml.match(/_xludf/g) ?? []).length;
  const validations: Record<string, string[]> = {};
  for (const [nom, chemin] of feuilles) {
    const x = lireTexte(zip, chemin);
    const e = (x.match(/\bt="e"/g) ?? []).length;
    const p = (x.match(/\bt="shared"/g) ?? []).length;
    nbErreurs += e;
    // Arrondis : feuille hors tableau (formule posée par plage) ; elle n'existera pas en v2, mesure à part.
    if (nom === 'Arrondis') partageesHorsTableau += p;
    else nbPartagees += p;
    nbXludf += (x.match(/_xludf/g) ?? []).length;
    validations[nom] = [...x.matchAll(/<dataValidation\b[^>]*\bsqref="([^"]+)"/g)].map(
      (m) => m[1] ?? '',
    );
    xml[nom] = { chemin, erreurs: e, partagees: p, validations: validations[nom] };
  }
  rapport['xml'] = xml;
  rapport['definedNames'] = /<definedNames>.*<\/definedNames>/s.exec(wbXml)?.[0] ?? null;
  rapport['calcPr'] = /<calcPr\b[^>]*>/.exec(wbXml)?.[0] ?? null;
  rapport['xludf'] = nbXludf;
  rapport['partageesFeuilleHorsTableau'] = partageesHorsTableau;
  const calcManuel = /<calcPr\b[^>]*calcMode="manual"/.test(wbXml);
  bloquer(nbErreurs > 0, `t="e" : ${nbErreurs}`);
  bloquer(nbPartagees > 0, `t="shared" : ${nbPartagees}`);
  bloquer(nbXludf > 0, `_xludf : ${nbXludf}`);
  bloquer(calcManuel, 'calcMode manuel enregistré');
  bloquer(
    (validations['Stock'] ?? []).length !== 1 || (validations['Mouvements'] ?? []).length !== 2,
    'validations : une par colonne attendue (Stock 1, Mouvements 2)',
  );

  // --- Cellules vides stylées ---
  const attendues = [
    { feuille: 'Stock', nbCol: 6, de: 2803, a: 5001 },
    { feuille: 'Mouvements', nbCol: 5, de: 2002, a: 10001 },
    { feuille: 'Tests', nbCol: 5, de: 302, a: 5001 },
  ];
  const manquantesParColonne: Record<string, number> = {};
  let manquantes = 0;
  for (const att of attendues) {
    const chemin = feuilles.get(att.feuille);
    if (chemin === undefined) throw new Error(`feuille ${att.feuille} absente`);
    const presentes = new Set<string>();
    for (const m of lireTexte(zip, chemin).matchAll(/<c r="([A-Z]+[0-9]+)" s="[0-9]+"\/>/g)) {
      presentes.add(m[1] ?? '');
    }
    for (let c = 0; c < att.nbCol; c++) {
      let n = 0;
      for (let r = att.de; r <= att.a; r++) if (!presentes.has(`${lettres(c)}${r}`)) n++;
      manquantesParColonne[`${att.feuille}!${lettres(c)}`] = n;
      manquantes += n;
    }
  }
  rapport['cellulesVidesManquantesParColonne'] = manquantesParColonne;

  // --- Lecture SheetJS (mesure) ---
  const XLSX = await import('xlsx');
  const t0 = performance.now();
  const wb = XLSX.read(octets, {
    type: 'array',
    cellDates: false,
    cellFormula: false,
    dense: true,
  });
  const dureeLecture = Math.round(performance.now() - t0);
  rapport['dureeLectureSheetJsMs'] = dureeLecture;
  bloquer(dureeLecture > 5000, `lecture SheetJS ${dureeLecture} ms > 5000`);
  const cel = (f: string, ligne: number, col: number): CellObject | undefined =>
    (wb.Sheets[f] as WorkSheet | undefined)?.['!data']?.[ligne - 1]?.[col];

  // --- Parité ---
  const somme = new Map<string, number>();
  for (let r = 2; r <= 10001; r++) {
    const id = normaliser(cel('Mouvements', r, 0));
    if (typeof id !== 'string') continue;
    if (normaliser(cel('Mouvements', r, 3)) !== 'trié') continue;
    const m = normaliser(cel('Mouvements', r, 4));
    if (typeof m !== 'number') continue;
    const k = id.toLowerCase();
    somme.set(k, (somme.get(k) ?? 0) + m);
  }
  interface Test {
    id: string;
    date: number | null;
    type: string;
    gpg: number | null;
  }
  const tests: Test[] = [];
  for (let r = 2; r <= 5001; r++) {
    const id = normaliser(cel('Tests', r, 0));
    if (typeof id !== 'string') continue;
    const d = normaliser(cel('Tests', r, 1));
    const g = normaliser(cel('Tests', r, 3));
    tests.push({
      id: id.toLowerCase(),
      date: typeof d === 'number' ? d : null,
      type: String(normaliser(cel('Tests', r, 2)) ?? ''),
      gpg: typeof g === 'number' ? g : null,
    });
  }
  const ecarts: string[] = [];
  let lotsVerifies = 0;
  const cmp = (r: number, nom: string, attendu: Valeur, relu: Valeur): void => {
    if (attendu !== relu)
      ecarts.push(`ligne ${r} ${nom} : TS=${String(attendu)} Excel=${String(relu)}`);
  };
  for (let r = 2; r <= 5001; r++) {
    const id = normaliser(cel('Stock', r, 0));
    if (typeof id !== 'string') {
      // ligne préformatée vide : toutes les colonnes calculées doivent être vides
      for (let c = 6; c <= 10; c++) cmp(r, `col${c}`, null, normaliser(cel('Stock', r, c)));
      continue;
    }
    lotsVerifies++;
    const brute = normaliser(cel('Stock', r, 1));
    const triee = normaliser(cel('Stock', r, 2));
    const cloture = normaliser(cel('Stock', r, 3));
    const annulee = normaliser(cel('Stock', r, 4));
    const restant =
      typeof triee === 'number' ? arrondi(triee - (somme.get(id.toLowerCase()) ?? 0), 3) : null;
    let statut: string;
    if (cloture !== null && annulee === null) statut = String(cloture);
    else if (triee === null && brute === null) statut = 'Masse inconnue';
    else if (triee === null) statut = 'À trier';
    else if (restant !== null && restant <= 0) statut = 'Épuisé';
    else statut = 'Disponible';
    const candidats = tests.filter(
      (t) => t.id === id.toLowerCase() && t.type === 'comptage' && t.gpg !== null,
    );
    const datees = candidats.filter((t) => t.date !== null);
    const dernier = datees.length === 0 ? null : Math.max(...datees.map((t) => t.date as number));
    const retenu = candidats.find((t) => dernier === null || t.date === dernier);
    const gpg = retenu?.gpg ?? null;
    const dispo = restant === null || gpg === null ? null : arrondi(Math.max(0, restant) * gpg, 0);
    cmp(r, 'restant', restant, normaliser(cel('Stock', r, 6)));
    cmp(r, 'statut', statut, normaliser(cel('Stock', r, 7)));
    cmp(r, 'dernierComptage', dernier, normaliser(cel('Stock', r, 8)));
    cmp(r, 'graines/g', gpg, normaliser(cel('Stock', r, 9)));
    cmp(r, 'graines dispo', dispo, normaliser(cel('Stock', r, 10)));
  }
  rapport['lotsVerifies'] = lotsVerifies;
  rapport['ecartsPariteDetail'] = ecarts.slice(0, 20);

  // --- Arrondis ---
  const ecartsArrondis: string[] = [];
  const tableArrondis: unknown[] = [];
  plan.arrondis.forEach((x, i) => {
    const excel = normaliser(cel('Arrondis', i + 2, 1));
    const ts = arrondi(x, 3);
    const naif = Math.round(x * 1000) / 1000;
    tableArrondis.push({ x, excelRound3: excel, tsArrondi3: ts, mathRoundNaif: naif });
    if (ts !== excel)
      ecartsArrondis.push(`x=${x} TS=${ts} Excel=${String(excel)} diff=${ts - Number(excel)}`);
  });
  rapport['tableArrondis'] = tableArrondis;

  // --- Sondes ---
  const sondesAlterees: string[] = [];
  plan.sondes.forEach((s, i) => {
    const relu = cel('Sondes', i + 1, 0);
    if (relu?.v !== s) sondesAlterees.push(`${JSON.stringify(s)} -> ${JSON.stringify(relu?.v)}`);
  });

  // --- Prototype d'écriture (JSZip, chaînes ciblées) ---
  const proto: Record<string, unknown> = {};
  async function ecrire(
    feuille: string,
    ref: string,
    contenu: (s: string) => string,
  ): Promise<{ zip2: ZipClasseur; octets2: Uint8Array; modifiees: string[] }> {
    const chemin = feuilles.get(feuille) as string;
    const x = lireTexte(zip, chemin);
    const motif = new RegExp(`<c r="${ref}" s="([0-9]+)"/>`, 'g');
    const trouves = [...x.matchAll(motif)];
    if (trouves.length !== 1)
      throw new Error(`${feuille}!${ref} : ${trouves.length} occurrence(s)`);
    const s = trouves[0]?.[1] ?? '';
    const apres = x.replace(motif, `<c r="${ref}" s="${s}"${contenu(s)}`);
    const octets2 = await regenererClasseur(zip, new Map([[chemin, apres]]));
    const zip2 = await ouvrirClasseur(octets2);
    return { zip2, octets2, modifiees: comparerParties(zip, zip2).modifiees };
  }
  try {
    const a = await ecrire('Stock', 'A2803', () => ' t="inlineStr"><is><t>SPK-PROTO</t></is></c>');
    const wA = XLSX.read(a.octets2, {
      type: 'array',
      cellDates: false,
      cellFormula: false,
      dense: true,
    });
    const vA = (wA.Sheets['Stock'] as WorkSheet)['!data']?.[2802]?.[0]?.v;
    proto['stock'] = { modifiees: a.modifiees, valeurRelue: vA };
    bloquer(vA !== 'SPK-PROTO' || a.modifiees.length !== 1, "prototype d'écriture Stock");
    const b = await ecrire('Mouvements', 'B2002', () => '><v>46000</v></c>');
    const wB = XLSX.read(b.octets2, {
      type: 'array',
      cellDates: false,
      cellFormula: false,
      dense: true,
    });
    const vB = (wB.Sheets['Mouvements'] as WorkSheet)['!data']?.[2001]?.[1]?.v;
    proto['mouvements'] = { modifiees: b.modifiees, valeurRelue: vB };
    bloquer(vB !== 46000 || b.modifiees.length !== 1, "prototype d'écriture Mouvements (date)");
  } catch (e) {
    proto['erreur'] = e instanceof Error ? e.message : String(e);
    bloquer(true, "prototype d'écriture : " + String(proto['erreur']));
  }

  // --- fullCalcOnLoad ---
  const wbFull = poserFullCalc(wbXml);
  const full = await regenererClasseur(zip, new Map([['xl/workbook.xml', wbFull]]));
  writeFileSync(resolve(dossier, 'spike-v2-fullcalc.xlsx'), full);
  rapport['calcPrFullCalc'] = /<calcPr\b[^>]*>/.exec(wbFull)?.[0] ?? null;

  bloquer(ecarts.length > 0, `parité : ${ecarts.length} écart(s)`);
  bloquer(manquantes > 0, `cellules vides stylées manquantes : ${manquantes}`);
  bloquer(ecartsArrondis.length > 0, `arrondis : ${ecartsArrondis.length} écart(s)`);
  bloquer(sondesAlterees.length > 0, `sondes altérées : ${sondesAlterees.length}`);

  mkdirSync(dossier, { recursive: true });
  const sortie = {
    ecartsParite: ecarts.length,
    erreursCache: nbErreurs,
    formulesPartagees: nbPartagees,
    cellulesVidesManquantes: manquantes,
    ecartsArrondis: ecartsArrondis.length,
    ecartsArrondisDetail: ecartsArrondis,
    sondesAlterees: sondesAlterees.length,
    sondesAltereesDetail: sondesAlterees,
    prototypeEcriture: proto,
    blocages,
    ...rapport,
  };
  writeFileSync(
    resolve(dossier, 'verification-spike.json'),
    JSON.stringify(sortie, null, 2),
    'utf8',
  );
  console.log(JSON.stringify({ ...sortie, xml: undefined, tableArrondis: undefined }, null, 2));
  if (blocages.length > 0) {
    console.error('BLOQUANT : ' + blocages.join(' ; '));
    process.exit(1);
  }
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
