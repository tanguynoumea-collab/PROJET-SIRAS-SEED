// Produit une base v2 écrite par l'app pour la recette Excel (06-D6) : une réception fictive (avec
// ses tests), une sortie chantier et un ajustement d'inventaire sur un lot Disponible, puis chacun
// des gestes de vie du lot : tri, test, élimination, fusion, annulation de clôture.
// Usage : npx tsx scripts/recette/produire-classeur-recette-v2.ts [source]
// Source par défaut : tests/fixtures/v2/mini-v2.xlsx. Sortie : donnees/recette/recette-v2.xlsx,
// jamais ailleurs (dossier ignoré par git : la source peut être une base réelle).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { controlerAnnulationCloture } from '../../src/domaine/gestes/controlerAnnulationCloture';
import { controlerCloture } from '../../src/domaine/gestes/controlerCloture';
import { controlerTest } from '../../src/domaine/gestes/controlerTest';
import { controlerTri } from '../../src/domaine/gestes/controlerTri';
import type { ResultatGeste } from '../../src/domaine/gestes/types';
import { controlerReception } from '../../src/domaine/controles/controlerReception';
import { serieDuJourLocal } from '../../src/domaine/dates/serie';
import { controlerMouvement } from '../../src/domaine/mouvements/controlerMouvement';
import { calculerVue } from '../../src/domaine/stock/vueLots';
import { ajouterLignes } from '../../src/domaine/xlsx/ajouterLignes';
import { appliquerOperation } from '../../src/domaine/xlsx/operation';
import { lireClasseurV2 } from '../../src/domaine/xlsx/lectureV2';

const SOURCE_DEFAUT = 'tests/fixtures/v2/mini-v2.xlsx';
const DOSSIER = resolve('donnees/recette');
const SORTIE = resolve(DOSSIER, 'recette-v2.xlsx');

function jj(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

async function principal(): Promise<void> {
  if (!(SORTIE + sep).startsWith(DOSSIER + sep) || !SORTIE.includes(`${sep}recette${sep}`)) {
    throw new Error('Écriture refusée : seul donnees/recette/ est permis.');
  }
  const source = process.argv[2] ?? SOURCE_DEFAUT;
  let octets: Uint8Array = new Uint8Array(readFileSync(source));
  const classeur = await lireClasseurV2(octets);
  const { listes } = classeur;
  const espece = listes.especes[0];
  const site = listes.sites[0];
  const client = listes.clients[0];
  const collecteur = listes.collecteurs[0];
  const lieu = listes.lieuxStockage[0];
  if (
    espece === undefined ||
    site === undefined ||
    client === undefined ||
    collecteur === undefined ||
    lieu === undefined
  ) {
    throw new Error('Listes incomplètes : impossible de produire le classeur de recette.');
  }

  const maintenant = new Date();
  const reception = controlerReception(
    {
      textes: {
        espece: espece.espece,
        dateReception: jj(maintenant),
        commune: site.commune ?? listes.communes[0] ?? '',
        site: site.site,
        client,
        collecteur,
        masseBrute: '1250',
        masseBruteUnite: 'g',
        masseTriee: '1000',
        masseTrieeUnite: 'g',
        dateComptage: jj(maintenant),
        grainesParGramme: '12',
        dateGermination: jj(maintenant),
        tauxGermination: '80',
        lieuStockage: lieu,
        remarques: 'LIGNE DE RECETTE : à supprimer',
      },
      origineNumero: 'propose',
      horsListe: [],
    },
    {
      listes,
      lots: classeur.lots,
      numerosFile: [],
      aujourdhui: maintenant,
    },
  );
  if (!reception.pret) {
    const p = reception.problemes.find((x) => x.gravite === 'erreur');
    throw new Error(`Réception de recette refusée : ${p?.message ?? 'erreur inconnue'}`);
  }
  const ajoutR = await ajouterLignes(octets, [
    { table: 'TabStock', valeurs: reception.valeurs.stock },
    ...reception.valeurs.tests.map((valeurs) => ({ table: 'TabTests' as const, valeurs })),
  ]);
  octets = ajoutR.bytes;
  const ecrites: Record<string, number[]> = { ...ajoutR.lignes };

  // Mouvements sur un lot Disponible de la base obtenue (le lot de recette, sinon un autre).
  const apres = await lireClasseurV2(octets);
  const vue = calculerVue(apres);
  const cible = vue.lots.find((l) => l.famille === 'disponible' && (l.restantG ?? 0) >= 300);
  if (cible === undefined) throw new Error('Aucun lot Disponible pour les mouvements de recette.');
  const base = {
    lot: cible.lot.identifiant,
    dateSerie: serieDuJourLocal(maintenant),
    destinationHorsListeConfirmee: false,
    brut: false,
  };
  const contexte = { vue, listes: apres.listes, aujourdhui: serieDuJourLocal(maintenant) };
  const sortie = controlerMouvement(
    {
      ...base,
      type: 'sortie chantier',
      masseTexte: '100',
      destination: apres.listes.destinations[0] ?? '',
      sens: 'en moins',
      motif: '',
      remarque: 'Sortie de recette',
    },
    contexte,
  );
  const ajustement = controlerMouvement(
    {
      ...base,
      type: "ajustement d'inventaire",
      masseTexte: '50',
      destination: '',
      sens: 'en plus',
      motif: 'Recette',
      remarque: 'Ajustement de recette',
    },
    contexte,
  );
  for (const [nom, r] of [
    ['Sortie', sortie],
    ['Ajustement', ajustement],
  ] as const) {
    if (!r.pret) {
      const p = r.problemes.find((x) => x.gravite === 'erreur');
      throw new Error(`${nom} de recette refusé : ${p?.message ?? 'erreur inconnue'}`);
    }
  }
  const ajoutM = await ajouterLignes(octets, [
    { table: 'TabMouvements', valeurs: sortie.valeurs },
    { table: 'TabMouvements', valeurs: ajustement.valeurs },
  ]);
  octets = ajoutM.bytes;
  ecrites['TabMouvements'] = ajoutM.lignes.TabMouvements;

  // Gestes de vie du lot : chacun passe par son contrôle puis par appliquerOperation, la base
  // étant relue entre deux gestes.
  const lotRecette = ajoutR.lignes.TabStock[0];
  if (lotRecette === undefined) throw new Error('Ligne de réception de recette introuvable.');
  const dateGeste = serieDuJourLocal(maintenant);
  const statuts: string[] = [];

  async function geste(
    nom: string,
    preparer: (
      v: ReturnType<typeof calculerVue>,
      l: Awaited<ReturnType<typeof lireClasseurV2>>['listes'],
    ) => ResultatGeste,
  ): Promise<void> {
    const c = await lireClasseurV2(octets);
    const v = calculerVue(c);
    const r = preparer(v, c.listes);
    if (!r.pret || r.ecritures === null) {
      const p = r.problemes.find((x) => x.gravite === 'erreur');
      throw new Error(`Geste « ${nom} » refusé : ${p?.message ?? 'erreur inconnue'}`);
    }
    const e = r.ecritures;
    const res = await appliquerOperation(octets, {
      completions: e.completion === null ? [] : [{ table: 'TabStock', ...e.completion }],
      ajouts: e.ajouts,
    });
    octets = res.bytes;
    for (const [table, lignes] of Object.entries(res.lignes)) {
      if (lignes.length > 0) (ecrites[table] ??= []).push(...lignes);
    }
    if (res.lignesCompletees.length > 0)
      (ecrites['TabStock (complété)'] ??= []).push(...res.lignesCompletees);
    statuts.push(`${nom} : ${r.statutApres ?? 'ok'}`);
  }
  const ctx = (
    v: ReturnType<typeof calculerVue>,
    l: Awaited<ReturnType<typeof lireClasseurV2>>['listes'],
  ) => ({
    vue: v,
    listes: l,
    aujourdhui: dateGeste,
  });
  const identifiantRecette = calculerVue(await lireClasseurV2(octets)).lots.find(
    (l) => l.ligne === lotRecette,
  )?.lot.identifiant;
  if (identifiantRecette === undefined) throw new Error('Lot de recette introuvable dans la vue.');
  const motif = (await lireClasseurV2(octets)).listes.motifs[0] ?? '';
  const eligibles = (v: ReturnType<typeof calculerVue>) =>
    v.lots.filter(
      (l) =>
        l.famille === 'disponible' &&
        (l.restantG ?? 0) > 0 &&
        l.lot.identifiant !== identifiantRecette &&
        l.lot.cloture === null,
    );
  let elimine = '';
  let fusionne = '';

  await geste('tri', (v, l) => {
    const l1 = v.lots.find((x) => x.famille === 'a_trier');
    if (l1 === undefined) throw new Error('Aucun lot À trier pour le geste de tri.');
    return controlerTri(
      { lot: l1.lot.identifiant, masseTexte: '500', dateSerie: dateGeste },
      ctx(v, l),
    );
  });
  await geste('test de germination', (v, l) =>
    controlerTest(
      { lot: identifiantRecette, type: 'germination', dateSerie: dateGeste, valeurTexte: '75' },
      ctx(v, l),
    ),
  );
  await geste('élimination', (v, l) => {
    const l1 = eligibles(v)[0];
    if (l1 === undefined) throw new Error('Aucun lot Disponible à éliminer.');
    elimine = l1.lot.identifiant;
    return controlerCloture(
      { lot: elimine, cloture: 'Éliminé', motif, destination: '', dateSerie: dateGeste },
      ctx(v, l),
    );
  });
  await geste('fusion', (v, l) => {
    const l1 = eligibles(v).find((x) => x.lot.identifiant !== elimine);
    if (l1 === undefined) throw new Error('Aucun second lot Disponible à fusionner.');
    fusionne = l1.lot.identifiant;
    return controlerCloture(
      {
        lot: fusionne,
        cloture: 'Fusionné',
        motif: '',
        destination: identifiantRecette,
        dateSerie: dateGeste,
      },
      ctx(v, l),
    );
  });
  await geste('annulation de clôture', (v, l) =>
    controlerAnnulationCloture({ lot: elimine, dateSerie: dateGeste }, ctx(v, l)),
  );

  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(SORTIE, octets);
  console.log(`Écrit : ${SORTIE}`);
  for (const [table, lignes] of Object.entries(ecrites)) {
    if (lignes.length > 0) console.log(`  ${table} : lignes ${lignes.join(', ')}`);
  }
  for (const ligne of statuts) console.log(`  ${ligne}`);
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
