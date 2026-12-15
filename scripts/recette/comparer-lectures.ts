// Mesure de la lecture des fiches : compare les valeurs lues à une saisie de référence (07.1 D-12, IA-102).
// Usage : npx tsx scripts/recette/comparer-lectures.ts "<paires.json>"
// Le fichier de paires vit hors du dépôt ou sous donnees/recette/ (ignoré par git).
// Code de sortie : 0 si aucun champ sous le seuil et aucune valeur inventée, 1 sinon, 2 si l'entrée est refusée.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { CHAMPS_SAISIE } from '../../src/domaine/controles/types';
import { comparerLectures, SEUIL_ALERTE } from '../../src/domaine/fiche-papier/mesureLecture';

const Valeurs = z.partialRecord(z.enum(CHAMPS_SAISIE), z.string());
const Entree = z.object({
  paires: z.array(z.object({ lue: Valeurs, reference: Valeurs })),
});

function principal(): number {
  const chemin = process.argv[2];
  if (chemin === undefined) {
    console.error('Usage : npx tsx scripts/recette/comparer-lectures.ts "<paires.json>"');
    return 2;
  }
  const fichier = resolve(chemin);
  if (!existsSync(fichier)) {
    console.error(`Fichier introuvable : ${fichier}`);
    return 2;
  }
  let entree: z.infer<typeof Entree>;
  try {
    entree = Entree.parse(JSON.parse(readFileSync(fichier, 'utf-8')));
  } catch (e) {
    console.error(`JSON invalide : ${e instanceof Error ? e.message : String(e)}`);
    return 2;
  }
  const r = comparerLectures(entree.paires);
  console.log(`Fiches comparées : ${r.fiches}`);
  console.log('champ ; justes / total ; taux');
  for (const champ of CHAMPS_SAISIE) {
    const m = r.parChamp[champ];
    if (m.taux === null) continue;
    console.log(`${champ} ; ${m.justes} / ${m.total} ; ${(m.taux * 100).toFixed(1)} %`);
  }
  console.log(`Global : ${r.global === null ? 'sans objet' : `${(r.global * 100).toFixed(1)} %`}`);
  console.log(
    `Cases vides sur le papier : ${r.casesVides.total} ; valeurs inventées par la lecture : ${r.casesVides.inventees}`,
  );
  if (r.referencesIncompletes > 0) {
    console.log(
      `Attention : ${r.referencesIncompletes} fiche(s) de référence sans tous les champs. Notez "" pour une case vide, sinon une valeur inventée échappe à la mesure.`,
    );
  }
  const seuil = Math.round(SEUIL_ALERTE * 100);
  console.log(
    `Champs sous le seuil de ${seuil} % : ${r.champsSousSeuil.length === 0 ? 'aucun' : r.champsSousSeuil.join(', ')}`,
  );
  return r.champsSousSeuil.length === 0 && r.casesVides.inventees === 0 ? 0 : 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(principal());
}
