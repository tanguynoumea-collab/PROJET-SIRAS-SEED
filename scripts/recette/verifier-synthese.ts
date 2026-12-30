// Recette de parité de la synthèse sur la base réelle (D-14, D-24). Lecture seule, rien n'est écrit.
// Usage : npx tsx scripts/recette/verifier-synthese.ts [classeur.xlsx]
// Sortie : des comptes et « égal » ou « différent », jamais le contenu de la base.
// Code 0 si tout est égal ou si la base est absente, 1 sinon.
import { existsSync, readFileSync } from 'node:fs';
import { projeterAttributs } from '../../src/domaine/especes/attributs';
import type { AttributsEspece } from '../../src/domaine/modele/typesV2';
import { serieDuJourLocal } from '../../src/domaine/dates/serie';
import { calculerSynthese } from '../../src/domaine/stock/syntheseStock';
import { calculerVue, type VueBase } from '../../src/domaine/stock/vueLots';
import { lireClasseurV2 } from '../../src/domaine/xlsx/lectureV2';
import { lireTables, type TableLue } from '../../src/domaine/xlsx/tables';
import { aplatirSynthese, comparer } from './comparer-synthese';
import { calculerReference } from './reference-synthese';

interface Passe {
  nom: string;
  tables: ReadonlyMap<string, TableLue>;
  attributs: readonly AttributsEspece[];
}

/** Rend vrai si toutes les rubriques sont égales. */
function jouer(passe: Passe, vue: VueBase, aujourdhui: number): boolean {
  console.log(`\n${passe.nom}`);
  const debut = performance.now();
  const synthese = calculerSynthese(vue, passe.attributs, aujourdhui);
  const duree = Math.round(performance.now() - debut);

  const aplatie = aplatirSynthese(synthese);
  const resultat = comparer(aplatie, calculerReference(passe.tables, aujourdhui));
  for (const r of resultat) {
    const verdict = r.ecarts === 0 ? 'égal' : `différent (${r.ecarts} écarts)`;
    console.log(`  ${r.rubrique} : ${r.elements} éléments, ${verdict}`);
  }

  const c = aplatie.aCompleter;
  const compter = (statut: string): number => vue.lots.filter((l) => l.statut === statut).length;
  console.log(
    `  Lots Disponible : ${c.disponibles}, À trier : ${compter('À trier')}, ` +
      `Masse inconnue : ${compter('Masse inconnue')}, hors liste : ${aplatie.horsListe}`,
  );
  console.log(
    `  Jamais comptés : ${c.jamaisComptes}, jamais testés : ${c.jamaisTestes}, ` +
      `tests anciens : ${c.testsAnciens}`,
  );
  console.log(`  calculerSynthese : ${duree} ms`);
  return resultat.every((r) => r.ecarts === 0);
}

async function principal(): Promise<void> {
  const chemin =
    process.argv[2] ?? process.env['SIRAS_V2'] ?? 'donnees/migration/Stock_graines_v2.xlsx';
  if (!existsSync(chemin)) {
    console.log('Recette sautée : base absente (normal hors du poste de développement).');
    return;
  }
  const octets = new Uint8Array(readFileSync(chemin));
  const classeur = await lireClasseurV2(octets);
  const { tables, erreurs } = await lireTables(octets, {
    tables: ['TabStock', 'TabMouvements', 'TabTests', 'TabEspeces'],
    saisieSeulement: true,
  });
  const vue = calculerVue(classeur);
  const aujourdhui = serieDuJourLocal(new Date());

  if (
    !jouer(
      { nom: 'Passe 1, base telle quelle', tables, attributs: classeur.attributsEspeces },
      vue,
      aujourdhui,
    )
  ) {
    process.exitCode = 1;
    return;
  }

  // Passe 2 : durées et seuils fictifs, posés sur une copie en mémoire des espèces. Sans eux,
  // « sous le seuil » et « durée dépassée » ne seraient comparés qu'à vide.
  const especes = tables.get('TabEspeces');
  if (especes === undefined) throw new Error('TabEspeces absent');
  const lignes = especes.lignes.map((l, i) => ({
    ligne: l.ligne,
    valeurs: {
      ...l.valeurs,
      'Durée de conservation (mois)': 12 * (1 + (i % 5)),
      'Seuil minimal (g)': 50 * (1 + (i % 7)),
    },
  }));
  const passe2: Passe = {
    nom: 'Passe 2, avec attributs fictifs en mémoire',
    tables: new Map([...tables, ['TabEspeces', { ...especes, lignes }]]),
    attributs: projeterAttributs(
      lignes,
      erreurs.filter((e) => e.table !== 'TabEspeces'),
    ),
  };
  if (!jouer(passe2, vue, aujourdhui)) process.exitCode = 1;
}

principal().catch((e: unknown) => {
  // Le message d'une erreur pourrait citer une valeur de la base : seul son nom est imprimé.
  console.log(`Recette en échec : ${e instanceof Error ? e.name : 'erreur inconnue'}`);
  process.exitCode = 1;
});
