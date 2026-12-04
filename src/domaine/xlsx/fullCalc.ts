// fullCalcOnLoad : posé à l'export, à l'amorçage et à la restauration (D-06, écart A1).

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

/** Vrai si la balise <calcPr> force le recalcul complet à l'ouverture. */
export function aFullCalcOnLoad(xml: string): boolean {
  const balise = /<calcPr\b[^>]*?\/?>/.exec(xml);
  if (balise === null) return false;
  return /\bfullCalcOnLoad="(1|true)"/.test(balise[0]);
}
