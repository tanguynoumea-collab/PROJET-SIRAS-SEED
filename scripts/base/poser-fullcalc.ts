// Pose fullCalcOnLoad="1" dans la balise <calcPr> de xl/workbook.xml (D-06).
// Usage : npx tsx scripts/base/poser-fullcalc.ts "<fichier.xlsx>"
// Idempotent : si l'attribut vaut déjà "1", le fichier n'est pas réécrit.
import { readFileSync, writeFileSync } from 'node:fs';
import { comparerParties } from '../../src/domaine/xlsx/integrite';
import { lireTexte, ouvrirClasseur, regenererClasseur } from '../../src/domaine/xlsx/zip';

const CHEMIN_WORKBOOK = 'xl/workbook.xml';

export function poserFullCalc(xml: string): string {
  const balise = /<calcPr\b[^>]*?\/?>/.exec(xml);
  if (balise === null) {
    // Aucune balise calcPr : on l'insère avant la fin du classeur, à l'endroit prévu par le schéma.
    const inseree = '<calcPr fullCalcOnLoad="1"/>';
    const apres = /<\/definedNames>|<\/sheets>/.exec(xml);
    if (apres === null) throw new Error('workbook.xml : ni <sheets> ni <definedNames> trouvés.');
    const position = apres.index + apres[0].length;
    return xml.slice(0, position) + inseree + xml.slice(position);
  }
  const ancienne = balise[0];
  let nouvelle: string;
  if (/\bfullCalcOnLoad="/.test(ancienne)) {
    nouvelle = ancienne.replace(/\bfullCalcOnLoad="[^"]*"/, 'fullCalcOnLoad="1"');
  } else {
    nouvelle = ancienne.replace(/<calcPr\b/, '<calcPr fullCalcOnLoad="1"');
  }
  if (nouvelle === ancienne) return xml;
  return xml.slice(0, balise.index) + nouvelle + xml.slice(balise.index + ancienne.length);
}

async function principal(): Promise<void> {
  const fichier = process.argv[2];
  if (fichier === undefined) {
    console.error('Usage : npx tsx scripts/base/poser-fullcalc.ts "<fichier.xlsx>"');
    process.exit(2);
  }
  const bytes = new Uint8Array(readFileSync(fichier));
  const zip = await ouvrirClasseur(bytes);
  const xml = lireTexte(zip, CHEMIN_WORKBOOK);
  const nouveau = poserFullCalc(xml);
  if (nouveau === xml) {
    console.log('fullCalcOnLoad="1" déjà posé : fichier inchangé.');
    return;
  }
  const sortie = await regenererClasseur(zip, new Map([[CHEMIN_WORKBOOK, nouveau]]));
  const diff = comparerParties(zip, await ouvrirClasseur(sortie));
  const attendu = JSON.stringify({ modifiees: [CHEMIN_WORKBOOK], ajoutees: [], manquantes: [] });
  if (JSON.stringify(diff) !== attendu) {
    throw new Error(`Seul ${CHEMIN_WORKBOOK} devait changer : ${JSON.stringify(diff)}`);
  }
  writeFileSync(fichier, sortie);
  console.log('fullCalcOnLoad="1" posé dans xl/workbook.xml.');
}

if (
  process.argv[1] !== undefined &&
  /poser-fullcalc\.ts$/.test(process.argv[1].replace(/\\/g, '/'))
) {
  principal().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
