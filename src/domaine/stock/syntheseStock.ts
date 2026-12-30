// Synthèse pure du stock (CALC-01, D-06 à D-13). « Aujourd'hui » est toujours reçu en paramètre.
// Tout nombre cliquable vient du prédicat du Stock (filtreStock.ts), jamais d'une seconde règle (D-17).
import { estRenseignee } from '../especes/attributs';
import { serieVersDateUtc } from '../dates/serie';
import type { SerieExcel } from '../modele/types';
import type { AttributsEspece } from '../modele/typesV2';
import {
  ageRelatif,
  creerContexteStock,
  filtrerLots,
  type ContexteStock,
  type CritereStock,
  type FiltreStock,
} from './filtreStock';
import { arrondir, arrondir3 } from './statut';
import type {
  ACompleter,
  Carte,
  ColonneAnnee,
  LigneEspece,
  LigneSeuil,
  LotAge,
  Plants,
  SousLeSeuil,
  StockParEspece,
  Synthese,
  Vieillissement,
  Visuel,
} from './syntheseTypes';
import type { LotCalcule, VueBase } from './vueLots';

/** Lots encore en stock, et leur regroupement par nom d'espèce normalisé. */
interface EnStock {
  lots: readonly LotCalcule[];
  parEspece: ReadonlyMap<string, readonly LotCalcule[]>;
}

function grouperEnStock(vue: VueBase, ctx: ContexteStock): EnStock {
  const lots = filtrerLots(vue.lots, { enStock: true }, ctx);
  const parEspece = new Map<string, LotCalcule[]>();
  for (const l of lots) {
    const groupe = parEspece.get(l.cleEspece);
    if (groupe) groupe.push(l);
    else parEspece.set(l.cleEspece, [l]);
  }
  return { lots, parEspece };
}

function tenter<T>(calcul: () => T): Carte<T> {
  try {
    return { ok: true, valeur: calcul() };
  } catch (e) {
    console.error('[synthese]', e);
    return { ok: false };
  }
}

const parNom = (a: string, b: string): number => a.localeCompare(b, 'fr');

function visuel(lots: readonly LotCalcule[], filtre: FiltreStock, ctx: ContexteStock): Visuel {
  return { filtre, nombre: filtrerLots(lots, filtre, ctx).length };
}

const visuelEspece = (espece: string, nombre: number): Visuel => ({
  filtre: { espece, enStock: true },
  nombre,
});

function calculerPlants(disponibles: readonly LotCalcule[]): Plants {
  let somme = 0;
  let calcules = 0;
  let plusAncienTest: SerieExcel | null = null;
  for (const l of disponibles) {
    const comptage = l.dernierComptage;
    const test = l.dernierTestGermination;
    if (l.restantG === null || comptage === null || test === null) continue;
    // Le taux de germination est une fraction de 0 à 1 (typesV2.ts).
    somme += l.restantG * comptage.valeur * test.valeur;
    calcules += 1;
    if (test.date !== null && (plusAncienTest === null || test.date < plusAncienTest))
      plusAncienTest = test.date;
  }
  if (calcules === 0) return { calculable: false, lotsDisponibles: disponibles.length };
  return {
    calculable: true,
    nombre: arrondir(somme, 0),
    lotsCalcules: calcules,
    lotsDisponibles: disponibles.length,
    plusAncienTest,
  };
}

function sommeG(
  lots: readonly LotCalcule[],
  masse: (l: LotCalcule) => number | null,
): number | null {
  if (lots.length === 0) return null;
  return arrondir3(lots.reduce((s, l) => s + (masse(l) ?? 0), 0));
}

function ligneEspece(cle: string, a: AttributsEspece, lots: readonly LotCalcule[]): LigneEspece {
  const disponibles = lots.filter((l) => l.famille === 'disponible');
  const aTrier = lots.filter((l) => l.famille === 'a_trier');
  return {
    cle,
    espece: a.espece,
    code: a.code,
    disponibles: disponibles.length,
    aTrier: aTrier.length,
    masseInconnue: lots.length - disponibles.length - aTrier.length,
    lots: lots.length,
    trieG: sommeG(disponibles, (l) => l.restantG),
    brutG: sommeG(aTrier, (l) =>
      l.lot.masseBruteG === null ? null : l.lot.masseBruteG - l.sortiBrutG,
    ),
    plants: calculerPlants(disponibles),
    visuel: visuelEspece(a.espece, lots.length),
  };
}

const parLots = (a: LigneEspece, b: LigneEspece): number =>
  b.lots - a.lots || parNom(a.espece, b.espece);

function calculerStock(vue: VueBase, ctx: ContexteStock): StockParEspece {
  const enStock = grouperEnStock(vue, ctx);
  const toutes = [...ctx.especes]
    .map(([cle, a]) => ligneEspece(cle, a, enStock.parEspece.get(cle) ?? []))
    .sort((a, b) => parNom(a.espece, b.espece));
  const presentes = toutes.filter((l) => l.lots > 0).sort(parLots);
  const premiere = presentes[0];
  return {
    avecDisponible: presentes.filter((l) => l.disponibles > 0),
    sansDisponible: presentes.filter((l) => l.disponibles === 0),
    toutes,
    // Tous statuts : un lot hors liste reste à rattacher, même épuisé (D-13).
    horsListe: visuel(vue.lots, { critere: { type: 'hors_liste' } }, ctx),
    lotsEnStock: enStock.lots.length,
    plusDeLots: premiere ? { espece: premiere.espece, lots: premiere.lots } : null,
  };
}

function ligneSeuil(
  cle: string,
  espece: string,
  seuilG: number,
  lots: readonly LotCalcule[],
): LigneSeuil | null {
  const disponibles = lots.filter((l) => l.famille === 'disponible');
  const trieG = sommeG(disponibles, (l) => l.restantG) ?? 0;
  if (trieG >= seuilG) return null;
  return {
    cle,
    espece,
    trieG,
    seuilG,
    rapport: trieG / seuilG,
    aVerifier: lots.some((l) => l.famille === 'a_trier' || l.famille === 'masse_inconnue'),
    visuel: lots.length === 0 ? null : visuelEspece(espece, lots.length),
  };
}

function calculerSousSeuil(vue: VueBase, ctx: ContexteStock): SousLeSeuil {
  const enStock = grouperEnStock(vue, ctx);
  let suivies = 0;
  const sous: LigneSeuil[] = [];
  const illisibles: string[] = [];
  for (const [cle, a] of ctx.especes) {
    const seuil = a.seuilMinimal;
    if (seuil.etat === 'illisible') illisibles.push(a.espece);
    if (seuil.etat !== 'renseigne') continue;
    suivies += 1;
    const ligne = ligneSeuil(cle, a.espece, seuil.valeur, enStock.parEspece.get(cle) ?? []);
    if (ligne) sous.push(ligne);
  }
  sous.sort((a, b) => a.rapport - b.rapport || parNom(a.espece, b.espece));
  return { suivies, sous, illisibles: illisibles.sort(parNom) };
}

const anneeReception = (l: LotCalcule): number | null =>
  l.lot.dateReception === null ? null : serieVersDateUtc(l.lot.dateReception).getUTCFullYear();

/** De la première à la dernière année, sans trou ; « sans date » à la fin si elle compte un lot. */
function histogramme(lots: readonly LotCalcule[], ctx: ContexteStock): ColonneAnnee[] {
  const colonne = (annee: number | null): ColonneAnnee => ({
    annee,
    visuel: visuel(lots, { enStock: true, critere: { type: 'annee', annee } }, ctx),
  });
  const annees = lots.map(anneeReception).filter((a): a is number => a !== null);
  const colonnes: ColonneAnnee[] = [];
  if (annees.length > 0) {
    const derniere = Math.max(...annees);
    for (let a = Math.min(...annees); a <= derniere; a++) colonnes.push(colonne(a));
  }
  const sansDate = colonne(null);
  if (sansDate.visuel.nombre > 0) colonnes.push(sansDate);
  return colonnes;
}

function lotAge(l: LotCalcule, ctx: ContexteStock): LotAge[] {
  const age = ageRelatif(l, ctx);
  if (age === null) return [];
  return [
    {
      ligne: l.ligne,
      code: l.code,
      numeroGroupe: l.numeroGroupe,
      espece: ctx.especes.get(l.cleEspece)!.espece,
      ageMois: age.ageMois,
      dureeMois: age.dureeMois,
      rapport: age.rapport,
    },
  ];
}

function calculerVieillissement(vue: VueBase, ctx: ContexteStock): Vieillissement {
  const enStock = grouperEnStock(vue, ctx);
  const filtre: FiltreStock = { enStock: true, critere: { type: 'duree_depassee' } };
  // filtrerLots rend déjà les dépassés dans l'ordre de la liste du Stock (D-19).
  const depasses = filtrerLots(enStock.lots, filtre, ctx).flatMap((l) => lotAge(l, ctx));
  const especes = [...ctx.especes];
  return {
    histogramme: histogramme(enStock.lots, ctx),
    especesSuivies: especes.filter(([, a]) => a.dureeConservation.etat === 'renseigne').length,
    especesSansDuree: especes.filter(
      ([cle, a]) => enStock.parEspece.has(cle) && a.dureeConservation.etat !== 'renseigne',
    ).length,
    depasses,
    visuelDepasses: { filtre, nombre: depasses.length },
    rapports: new Map(
      enStock.lots.flatMap((l) => lotAge(l, ctx)).map((l) => [l.ligne, l.rapport] as const),
    ),
    illisibles: especes
      .filter(([, a]) => a.dureeConservation.etat === 'illisible')
      .map(([, a]) => a.espece)
      .sort(parNom),
  };
}

function calculerACompleter(vue: VueBase, ctx: ContexteStock): ACompleter {
  const enStock = grouperEnStock(vue, ctx);
  const disponibles = filtrerLots(vue.lots, { statut: 'Disponible' }, ctx);
  const lien = (type: Exclude<CritereStock['type'], 'annee'>): Visuel =>
    visuel(disponibles, { statut: 'Disponible', critere: { type } }, ctx);
  const jamaisComptes = lien('jamais_compte');
  const jamaisTestes = lien('jamais_teste');
  const especes = [...ctx.especes].filter(([cle]) => enStock.parEspece.has(cle));
  return {
    disponibles: disponibles.length,
    comptes: disponibles.length - jamaisComptes.nombre,
    testes: disponibles.length - jamaisTestes.nombre,
    jamaisComptes,
    jamaisTestes,
    testsAnciens: lien('test_ancien'),
    testsSansDate: lien('test_sans_date'),
    especesRenseignees: especes.filter(([, a]) => estRenseignee(a)).length,
    especesEnStock: especes.length,
  };
}

export function calculerSynthese(
  vue: VueBase,
  attributs: readonly AttributsEspece[],
  aujourdhui: SerieExcel,
): Synthese {
  const ctx = creerContexteStock(attributs, aujourdhui);
  return {
    stock: tenter(() => calculerStock(vue, ctx)),
    sousSeuil: tenter(() => calculerSousSeuil(vue, ctx)),
    vieillissement: tenter(() => calculerVieillissement(vue, ctx)),
    aCompleter: tenter(() => calculerACompleter(vue, ctx)),
  };
}

type VisuelNomme = { nom: string; visuel: Visuel };

function visuelsStock(s: StockParEspece): VisuelNomme[] {
  const especes = (prefixe: string, lignes: readonly LigneEspece[]): VisuelNomme[] =>
    lignes.filter((l) => l.lots > 0).map((l) => ({ nom: `${prefixe}:${l.cle}`, visuel: l.visuel }));
  return [
    ...especes('espece', [...s.avecDisponible, ...s.sansDisponible]),
    ...especes('toutes', s.toutes),
    { nom: 'hors_liste', visuel: s.horsListe },
  ];
}

const visuelsSeuil = (s: SousLeSeuil): VisuelNomme[] =>
  s.sous.flatMap((l) => (l.visuel ? [{ nom: `seuil:${l.cle}`, visuel: l.visuel }] : []));

const visuelsAge = (v: Vieillissement): VisuelNomme[] => [
  ...v.histogramme.map((c) => ({ nom: `annee:${c.annee}`, visuel: c.visuel })),
  { nom: 'duree_depassee', visuel: v.visuelDepasses },
];

const visuelsACompleter = (a: ACompleter): VisuelNomme[] => [
  { nom: 'jamais_compte', visuel: a.jamaisComptes },
  { nom: 'jamais_teste', visuel: a.jamaisTestes },
  { nom: 'test_ancien', visuel: a.testsAnciens },
  { nom: 'test_sans_date', visuel: a.testsSansDate },
];

/** Tous les visuels cliquables des cartes calculées : la liste que vérifie le test de D-17. */
export function visuelsDe(s: Synthese): VisuelNomme[] {
  return [
    ...(s.stock.ok ? visuelsStock(s.stock.valeur) : []),
    ...(s.sousSeuil.ok ? visuelsSeuil(s.sousSeuil.valeur) : []),
    ...(s.vieillissement.ok ? visuelsAge(s.vieillissement.valeur) : []),
    ...(s.aCompleter.ok ? visuelsACompleter(s.aCompleter.valeur) : []),
  ];
}
