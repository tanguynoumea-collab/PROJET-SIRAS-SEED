// Calcul de référence de la synthèse du stock (D-14, CALC-01).
//
// Ce fichier redit à part les règles de la synthèse, depuis les cellules brutes des tableaux. Il ne
// réutilise ni les statuts, ni les dates, ni la normalisation des noms, ni l'arrondi de l'app : un
// contrôle écrit avec les mêmes fonctions que le code ne prouverait que sa cohérence avec lui-même.
// Ne pas factoriser avec src/. Seuls des types du lecteur de cellules sont importés.
import type { LigneLue, ValeurLue } from '../../src/domaine/xlsx/tables';

export interface ResultatReference {
  /** Espèces de la liste ayant un lot encore en stock, triées par clé. */
  especes: {
    cle: string;
    disponibles: number;
    aTrier: number;
    masseInconnue: number;
    trieG: number | null;
    brutG: number | null;
    plants: number | null;
    lotsCalcules: number;
    plusAncienTest: number | null;
  }[];
  horsListe: number;
  /** Dans l'ordre affiché. */
  sousSeuil: { cle: string; trieG: number; seuilG: number; aVerifier: boolean }[];
  /** Lots à la durée dépassée (ligne du Stock), dans l'ordre affiché. */
  depasses: { ligne: number; ageMois: number; dureeMois: number }[];
  histogramme: { annee: number | null; nombre: number }[];
  aCompleter: {
    disponibles: number;
    jamaisComptes: number;
    jamaisTestes: number;
    testsAnciens: number;
    testsSansDate: number;
    especesRenseignees: number;
    especesEnStock: number;
  };
  suivi: {
    /** Espèces au seuil valide. */
    seuils: number;
    /** Espèces à la durée valide. */
    durees: number;
    /** Clés des espèces encore en stock sans durée valide, dans l'ordre affiché. */
    sansDuree: string[];
    /** Espèce qui a le plus de lots encore en stock. */
    plusDeLots: { cle: string; lots: number } | null;
  };
}

type Valeurs = LigneLue['valeurs'];
type Tables = ReadonlyMap<string, { lignes: readonly LigneLue[] }>;
type Statut = 'disponible' | 'a_trier' | 'masse_inconnue' | 'epuise' | 'cloture';

interface Lot {
  ligne: number;
  statut: Statut;
  cleEspece: string;
  reception: number | null;
  restant: number;
  brutRestant: number;
}

interface Test {
  date: number | null;
  valeur: number;
}

interface Espece {
  cle: string;
  nom: string;
  duree: number | null;
  seuil: number | null;
  renseignee: boolean;
}

const JOUR_MS = 86_400_000;
const ORIGINE_MS = Date.UTC(1899, 11, 30);
const MOIS_TEST_ANCIEN = 12;

function lignesDe(tables: Tables, nom: string): readonly LigneLue[] {
  const table = tables.get(nom);
  if (table === undefined) throw new Error(`Tableau absent : ${nom}.`);
  return table.lignes;
}

const nombreOuNull = (v: ValeurLue | undefined): number | null =>
  typeof v === 'number' ? v : null;

const texteDe = (v: ValeurLue | undefined): string =>
  v === null || v === undefined ? '' : String(v);

const jourOuNull = (v: ValeurLue | undefined): number | null =>
  typeof v === 'number' ? Math.floor(v) : null;

/** Mot d'une liste : sans casse, comme le comparent les formules Excel du classeur (SPEC_V2). */
const motDe = (v: ValeurLue | undefined): string => texteDe(v).toLowerCase();

const estVide = (v: ValeurLue | undefined): boolean => texteDe(v) === '';

/** Arrondi à 3 décimales, la demie s'éloignant de zéro. */
function au1000e(x: number): number {
  const milliemes = Math.round(Number((Math.abs(x) * 1000).toPrecision(12)));
  return (x < 0 ? -milliemes : milliemes) / 1000;
}

/** Nom d'espèce sans accents, sans casse et sans espaces doubles. */
function cleNom(nom: string): string {
  return nom
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/\s+/)
    .filter((mot) => mot !== '')
    .join(' ');
}

const calendrier = (jour: number): Date => new Date(ORIGINE_MS + jour * JOUR_MS);
const enJour = (ms: number): number => Math.round((ms - ORIGINE_MS) / JOUR_MS);

/** Même jour n mois plus tard, borné à la fin du mois d'arrivée. */
function plusMois(jour: number, n: number): number {
  const d = calendrier(jour);
  const annee = d.getUTCFullYear();
  const mois = d.getUTCMonth() + n;
  const dernier = new Date(Date.UTC(annee, mois + 1, 0)).getUTCDate();
  return enJour(Date.UTC(annee, mois, Math.min(d.getUTCDate(), dernier)));
}

/** Mois révolus depuis la réception ; 0 si elle est à venir. */
function moisRevolus(reception: number, aujourdhui: number): number {
  let n = 0;
  while (plusMois(reception, n + 1) <= aujourdhui) n += 1;
  return n;
}

function rapportAge(reception: number, duree: number, aujourdhui: number): number {
  if (reception > aujourdhui) return 0;
  const n = moisRevolus(reception, aujourdhui);
  const debut = plusMois(reception, n);
  const fin = plusMois(reception, n + 1);
  return (n + (aujourdhui - debut) / (fin - debut)) / duree;
}

function sommeMouvements(lignes: readonly LigneLue[], porteSur: string): Map<string, number> {
  const sommes = new Map<string, number>();
  for (const { valeurs } of lignes) {
    if (motDe(valeurs['Porte sur']) !== porteSur) continue;
    const id = texteDe(valeurs['Identifiant']).toLowerCase();
    sommes.set(id, (sommes.get(id) ?? 0) + (nombreOuNull(valeurs['Masse (g)']) ?? 0));
  }
  return sommes;
}

/** Par identifiant : la date la plus récente (première ligne si égalité), à défaut la première sans date. */
function derniersTests(
  lignes: readonly LigneLue[],
  type: string,
  mesure: string,
): Map<string, Test> {
  const retenus = new Map<string, Test>();
  for (const { valeurs } of lignes) {
    if (motDe(valeurs['Type']) !== type) continue;
    const valeur = nombreOuNull(valeurs[mesure]);
    if (valeur === null) continue;
    const id = texteDe(valeurs['Identifiant']).toLowerCase();
    const date = jourOuNull(valeurs['Date']);
    const actuel = retenus.get(id);
    const meilleur =
      actuel === undefined || (date !== null && (actuel.date === null || date > actuel.date));
    if (meilleur) retenus.set(id, { date, valeur });
  }
  return retenus;
}

function statutDe(valeurs: Valeurs, restant: number): Statut {
  if (!estVide(valeurs['Clôture']) && estVide(valeurs['Clôture annulée'])) return 'cloture';
  const triee = nombreOuNull(valeurs['Masse triée (g)']);
  if (triee === null) {
    return nombreOuNull(valeurs['Masse brute (g)']) === null ? 'masse_inconnue' : 'a_trier';
  }
  return restant <= 0 ? 'epuise' : 'disponible';
}

function lireEspeces(lignes: readonly LigneLue[]): Map<string, Espece> {
  const especes = new Map<string, Espece>();
  const textes = ['Famille', 'Port', 'Endémisme', 'Milieu', 'Type de graine'];
  for (const { valeurs } of lignes) {
    const nom = texteDe(valeurs['Espèce']);
    const cle = cleNom(nom);
    if (cle === '' || especes.has(cle)) continue;
    const d = valeurs['Durée de conservation (mois)'];
    const s = valeurs['Seuil minimal (g)'];
    const duree = typeof d === 'number' && Number.isInteger(d) && d > 0 ? d : null;
    const seuil = typeof s === 'number' && s > 0 ? s : null;
    const unTexte = textes.some((entete) => {
      const v = valeurs[entete];
      return typeof v === 'string' && v.trim() !== '';
    });
    especes.set(cle, {
      cle,
      nom,
      duree,
      seuil,
      renseignee: unTexte || duree !== null || seuil !== null,
    });
  }
  return especes;
}

const enStock = (lot: Lot): boolean =>
  lot.statut === 'disponible' || lot.statut === 'a_trier' || lot.statut === 'masse_inconnue';

/** Suivi des espèces : la plus fournie a le plus de lots en stock, puis vient le nom en ordre français. */
function calculerSuivi(
  especes: ReadonlyMap<string, Espece>,
  enStockParEspece: ReadonlyMap<string, readonly Lot[]>,
): ResultatReference['suivi'] {
  const liste = [...especes.values()];
  const fournies = liste
    .map((e) => ({ ...e, lots: enStockParEspece.get(e.cle)?.length ?? 0 }))
    .filter((e) => e.lots > 0)
    .sort((a, b) => b.lots - a.lots || a.nom.localeCompare(b.nom, 'fr'));
  const premiere = fournies[0];
  return {
    seuils: liste.filter((e) => e.seuil !== null).length,
    durees: liste.filter((e) => e.duree !== null).length,
    sansDuree: fournies.filter((e) => e.duree === null).map((e) => e.cle),
    plusDeLots: premiere === undefined ? null : { cle: premiere.cle, lots: premiere.lots },
  };
}

export function calculerReference(tables: Tables, aujourdhui: number): ResultatReference {
  const mouvements = lignesDe(tables, 'TabMouvements');
  const tests = lignesDe(tables, 'TabTests');
  const sortiesTriees = sommeMouvements(mouvements, 'trié');
  const sortiesBrutes = sommeMouvements(mouvements, 'brut');
  const comptages = derniersTests(tests, 'comptage', 'Graines par gramme');
  const germinations = derniersTests(tests, 'germination', 'Taux de germination');
  const especes = lireEspeces(lignesDe(tables, 'TabEspeces'));

  const lots: (Lot & { id: string })[] = [];
  for (const { ligne, valeurs } of lignesDe(tables, 'TabStock')) {
    const id = texteDe(valeurs['Identifiant']).toLowerCase();
    const triee = nombreOuNull(valeurs['Masse triée (g)']);
    const brute = nombreOuNull(valeurs['Masse brute (g)']);
    const restant = triee === null ? 0 : au1000e(triee - (sortiesTriees.get(id) ?? 0));
    lots.push({
      id,
      ligne,
      statut: statutDe(valeurs, restant),
      cleEspece: cleNom(texteDe(valeurs['Espèce'])),
      reception: jourOuNull(valeurs['Date de réception']),
      restant,
      brutRestant: brute === null ? 0 : brute - (sortiesBrutes.get(id) ?? 0),
    });
  }

  // Stock par espèce et groupe hors liste.
  const parEspece = new Map<string, (Lot & { id: string })[]>();
  let horsListe = 0;
  for (const lot of lots) {
    if (!especes.has(lot.cleEspece)) {
      horsListe += 1;
      continue;
    }
    if (!enStock(lot)) continue;
    const groupe = parEspece.get(lot.cleEspece);
    if (groupe === undefined) parEspece.set(lot.cleEspece, [lot]);
    else groupe.push(lot);
  }

  const lignesEspeces: ResultatReference['especes'] = [];
  for (const [cle, groupe] of parEspece) {
    let disponibles = 0;
    let aTrier = 0;
    let masseInconnue = 0;
    let trie = 0;
    let brut = 0;
    let plants = 0;
    let lotsCalcules = 0;
    let plusAncienTest: number | null = null;
    for (const lot of groupe) {
      if (lot.statut === 'a_trier') {
        aTrier += 1;
        brut += lot.brutRestant;
        continue;
      }
      if (lot.statut === 'masse_inconnue') {
        masseInconnue += 1;
        continue;
      }
      disponibles += 1;
      trie += lot.restant;
      const comptage = comptages.get(lot.id);
      const germination = germinations.get(lot.id);
      if (comptage === undefined || germination === undefined) continue;
      plants += lot.restant * comptage.valeur * germination.valeur;
      lotsCalcules += 1;
      const date = germination.date;
      if (date !== null && (plusAncienTest === null || date < plusAncienTest))
        plusAncienTest = date;
    }
    lignesEspeces.push({
      cle,
      disponibles,
      aTrier,
      masseInconnue,
      trieG: disponibles === 0 ? null : au1000e(trie),
      brutG: aTrier === 0 ? null : au1000e(brut),
      plants: lotsCalcules === 0 ? null : Math.round(plants),
      lotsCalcules,
      plusAncienTest,
    });
  }
  lignesEspeces.sort((a, b) => (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));

  // Sous le seuil, espèces sans lot comprises.
  const calculees = new Map(lignesEspeces.map((e) => [e.cle, e]));
  const sous: (ResultatReference['sousSeuil'][number] & { nom: string })[] = [];
  for (const espece of especes.values()) {
    if (espece.seuil === null) continue;
    const stock = calculees.get(espece.cle);
    const trieG = stock?.trieG ?? 0;
    if (!(trieG < espece.seuil)) continue;
    sous.push({
      cle: espece.cle,
      nom: espece.nom,
      trieG,
      seuilG: espece.seuil,
      aVerifier: stock !== undefined && stock.aTrier + stock.masseInconnue > 0,
    });
  }
  sous.sort((a, b) => a.trieG / a.seuilG - b.trieG / b.seuilG || a.nom.localeCompare(b.nom, 'fr'));

  // Durée de conservation dépassée.
  const depasses: (ResultatReference['depasses'][number] & {
    rapport: number;
    reception: number;
  })[] = [];
  for (const lot of lots) {
    const duree = especes.get(lot.cleEspece)?.duree ?? null;
    if (!enStock(lot) || lot.reception === null || duree === null) continue;
    if (!(plusMois(lot.reception, duree) < aujourdhui)) continue;
    depasses.push({
      ligne: lot.ligne,
      ageMois: moisRevolus(lot.reception, aujourdhui),
      dureeMois: duree,
      reception: lot.reception,
      rapport: rapportAge(lot.reception, duree, aujourdhui),
    });
  }
  depasses.sort((a, b) => b.rapport - a.rapport || a.reception - b.reception || a.ligne - b.ligne);

  // Histogramme par année de réception.
  const parAnnee = new Map<number, number>();
  let sansDate = 0;
  for (const lot of lots) {
    if (!enStock(lot)) continue;
    if (lot.reception === null) {
      sansDate += 1;
      continue;
    }
    const annee = calendrier(lot.reception).getUTCFullYear();
    parAnnee.set(annee, (parAnnee.get(annee) ?? 0) + 1);
  }
  const histogramme: ResultatReference['histogramme'] = [];
  if (parAnnee.size > 0) {
    const annees = [...parAnnee.keys()];
    for (let a = Math.min(...annees); a <= Math.max(...annees); a++) {
      histogramme.push({ annee: a, nombre: parAnnee.get(a) ?? 0 });
    }
  }
  if (sansDate > 0) histogramme.push({ annee: null, nombre: sansDate });

  // À compléter : lots Disponible seulement ; « test » désigne le test de germination.
  const aCompleter: ResultatReference['aCompleter'] = {
    disponibles: 0,
    jamaisComptes: 0,
    jamaisTestes: 0,
    testsAnciens: 0,
    testsSansDate: 0,
    especesRenseignees: 0,
    especesEnStock: lignesEspeces.length,
  };
  for (const lot of lots) {
    if (lot.statut !== 'disponible') continue;
    aCompleter.disponibles += 1;
    if (!comptages.has(lot.id)) aCompleter.jamaisComptes += 1;
    const germination = germinations.get(lot.id);
    if (germination === undefined) aCompleter.jamaisTestes += 1;
    else if (germination.date === null) aCompleter.testsSansDate += 1;
    else if (plusMois(germination.date, MOIS_TEST_ANCIEN) < aujourdhui) {
      aCompleter.testsAnciens += 1;
    }
  }
  aCompleter.especesRenseignees = lignesEspeces.filter(
    (e) => especes.get(e.cle)?.renseignee === true,
  ).length;

  return {
    especes: lignesEspeces,
    horsListe,
    sousSeuil: sous.map(({ cle, trieG, seuilG, aVerifier }) => ({
      cle,
      trieG,
      seuilG,
      aVerifier,
    })),
    depasses: depasses.map(({ ligne, ageMois, dureeMois }) => ({ ligne, ageMois, dureeMois })),
    histogramme,
    aCompleter,
    suivi: calculerSuivi(especes, parEspece),
  };
}
