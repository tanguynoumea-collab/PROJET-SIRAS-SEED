import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Critère d'abandon D-05 : ABANDON si S5 n'est pas PASS, ou si S3, S3b et S3c ne sont pas PASS.
 * @param {{ tests?: Record<string, { statut?: string }> }} resultats
 */
export function evaluer(resultats) {
  const tests = resultats?.tests ?? {};
  const ok = (id) => tests[id]?.statut === 'PASS';
  const echec = (id) => tests[id]?.statut === 'FAIL';
  const abandon = !ok('S5') || (!ok('S3') && !ok('S3b') && !ok('S3c'));
  const lignes = [`VERDICT: ${abandon ? 'ABANDON' : 'CONTINUER'}`];
  if (!abandon) {
    if (!ok('S3') && ok('S3b')) lignes.push('REPLI: enveloppe-json');
    else if (!ok('S3') && !ok('S3b') && ok('S3c')) lignes.push('REPLI: db-200k');
  }
  if (!ok('S2')) lignes.push('REPLI: singlefile');
  if (echec('S7') || echec('S8')) lignes.push('REPLI: H7');
  return { abandon, lignes };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let resultats;
  try {
    resultats = JSON.parse(readFileSync(process.argv[2] ?? '', 'utf8'));
  } catch (e) {
    console.error(`JSON illisible : ${e.message}`);
    process.exit(2);
  }
  console.log(evaluer(resultats).lignes.join('\n'));
}
