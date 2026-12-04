// Compare les lectures S7 (page entière, bandeaux) aux valeurs vraies.
// Usage : node scripts/spike/comparer-s7.mjs spike/resultats/s6-s8.json spike/resultats/s7-verite.json
import { readFileSync } from 'node:fs';

const [, , fichierResultats, fichierVerite] = process.argv;
if (!fichierResultats || !fichierVerite) {
  console.error('Usage : node comparer-s7.mjs <s6-s8.json> <s7-verite.json>');
  process.exit(2);
}

const lire = (p) => {
  const t = readFileSync(p, 'utf8');
  return JSON.parse(t.charCodeAt(0) === 0xfeff ? t.slice(1) : t);
};
const resultats = lire(fichierResultats);
const verite = lire(fichierVerite);
delete verite.source;

function normaliser(v) {
  if (v === null || v === undefined) return '';
  let s = String(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  // Nombres : virgule décimale -> point ; espaces internes d'un nombre ignorés (26 49 03 = 264903).
  if (/^[\d\s.,]+$/.test(s)) s = s.replace(/\s/g, '').replace(',', '.');
  return s;
}

const modes = [
  ['page', 'S7-page'],
  ['bandeaux', 'S7-bandeaux'],
];

const pourcentages = {};
for (const [mode, cle] of modes) {
  const entree = resultats[cle];
  if (!entree) {
    console.log(`## ${mode}\n\nEntrée ${cle} absente.\n`);
    continue;
  }
  const m = entree.mesures ?? {};
  let champs;
  try {
    champs = JSON.parse(m.reponse).champs;
    if (!champs) throw new Error('pas de champs');
  } catch {
    console.log(`## ${mode}\n\nréponse non JSON\n`);
    continue;
  }
  let exacts = 0;
  let faux = 0;
  let vides = 0;
  const detail = [];
  for (const [champ, vrai] of Object.entries(verite)) {
    const lu = champs[champ];
    const brut = lu ? lu.brut : null;
    if (brut === null || brut === undefined || lu?.confiance === 'illisible') {
      vides++;
      detail.push(`| ${champ} | ${vrai} | (vide) | vide honnête |`);
    } else if (normaliser(brut) === normaliser(vrai)) {
      exacts++;
      detail.push(`| ${champ} | ${vrai} | ${brut} | exact (${lu.confiance}) |`);
    } else {
      faux++;
      detail.push(`| ${champ} | ${vrai} | ${brut} | faux (${lu.confiance}) |`);
    }
  }
  const total = Object.keys(verite).length;
  const pct = Math.round((exacts / total) * 100);
  pourcentages[mode] = pct;
  const ua = /iPhone|Android|Mobile/.test(entree.ua ?? '') ? 'mobile' : 'PC';
  console.log(`## Mode ${mode} (${ua})\n`);
  console.log('| exacts | faux | vides honnêtes | total | % exacts | latence (ms) | images |');
  console.log('|---|---|---|---|---|---|---|');
  console.log(
    `| ${exacts} | ${faux} | ${vides} | ${total} | ${pct} % | ${m.latenceMs} | ${m.nbImages} |\n`,
  );
  console.log('| champ | vrai | lu | verdict |');
  console.log('|---|---|---|---|');
  console.log(detail.join('\n') + '\n');
}

const p = pourcentages.page ?? -1;
const b = pourcentages.bandeaux ?? -1;
let meilleur = 'aucun';
if (p >= 60 || b >= 60) {
  // Égalité : la page entière, moins chère (1 image) et plus rapide.
  meilleur = p >= b ? 'page' : 'bandeaux';
}
console.log(`MEILLEUR: ${meilleur}`);
