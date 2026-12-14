// FORMAT 1 : lu seulement par les scripts de migration.
// Lecture du classeur par nom d'en-tête. Seules les colonnes de saisie sont lues :
// les valeurs en cache des colonnes à formule ne sont jamais utilisées (D-09).
import type { CellObject, WorkSheet } from 'xlsx';
import { ENTETES_LISTES, ENTETES_SORTIES, ENTETES_STOCK } from '../modele/colonnes';
import { schemaClasseur, schemaListes, schemaLot, schemaSortie } from '../modele/schemas';
import type { Classeur, Listes, Lot, SchemaTable, Sortie } from '../../modele/types';
import { ErreurLecture } from '../../xlsx/erreurs';
import { indexColonne, lireSchemas } from '../../xlsx/schema';
import { ouvrirClasseur } from '../../xlsx/zip';

export { ErreurLecture } from '../../xlsx/erreurs';

type Genre = 'texte' | 'nombre';

interface ChampTable {
  champ: string;
  entete: string;
  genre: Genre;
}

const CHAMPS_STOCK: readonly ChampTable[] = [
  { champ: 'numeroLot', entete: ENTETES_STOCK.numeroLot, genre: 'texte' },
  { champ: 'espece', entete: ENTETES_STOCK.espece, genre: 'texte' },
  { champ: 'dateReception', entete: ENTETES_STOCK.dateReception, genre: 'nombre' },
  { champ: 'lieuCollecte', entete: ENTETES_STOCK.lieuCollecte, genre: 'texte' },
  { champ: 'client', entete: ENTETES_STOCK.client, genre: 'texte' },
  { champ: 'collecteur', entete: ENTETES_STOCK.collecteur, genre: 'texte' },
  { champ: 'masseBruteG', entete: ENTETES_STOCK.masseBrute, genre: 'nombre' },
  { champ: 'masseTrieeG', entete: ENTETES_STOCK.masseTriee, genre: 'nombre' },
  { champ: 'dateComptage', entete: ENTETES_STOCK.dateComptage, genre: 'nombre' },
  { champ: 'grainesParGramme', entete: ENTETES_STOCK.grainesParGramme, genre: 'nombre' },
  { champ: 'dateGermination', entete: ENTETES_STOCK.dateGermination, genre: 'nombre' },
  { champ: 'tauxGermination', entete: ENTETES_STOCK.tauxGermination, genre: 'nombre' },
  { champ: 'remarques', entete: ENTETES_STOCK.remarques, genre: 'texte' },
];

const CHAMPS_SORTIES: readonly ChampTable[] = [
  { champ: 'numeroLot', entete: ENTETES_SORTIES.numeroLot, genre: 'texte' },
  { champ: 'dateSortie', entete: ENTETES_SORTIES.dateSortie, genre: 'nombre' },
  { champ: 'poidsFourniG', entete: ENTETES_SORTIES.poidsFourni, genre: 'nombre' },
  { champ: 'destination', entete: ENTETES_SORTIES.destination, genre: 'texte' },
  { champ: 'remarques', entete: ENTETES_SORTIES.remarques, genre: 'texte' },
];

/** En-têtes exigés mais jamais lus (colonnes à formule) : leur absence signale un classeur modifié. */
const ENTETES_FORMULE_STOCK: readonly string[] = [
  ENTETES_STOCK.codeEspece,
  ENTETES_STOCK.identifiant,
  ENTETES_STOCK.masseRestante,
  ENTETES_STOCK.grainesDisponibles,
  ENTETES_STOCK.pepiniereVentes,
];
const ENTETES_FORMULE_SORTIES: readonly string[] = [ENTETES_SORTIES.verification];

type Feuille = WorkSheet;

function cellule(feuille: Feuille, ligne: number, colonne: number): CellObject | undefined {
  return feuille['!data']?.[ligne - 1]?.[colonne];
}

function brut(c: CellObject | undefined): string | number | boolean | null {
  if (c === undefined || c === null) return null;
  if (c.t === 'e' || c.t === 'z') return null;
  const v = c.v;
  if (v === undefined || v === null) return null;
  if (v instanceof Date) return null; // cellDates est désactivé : ne doit pas arriver
  return v;
}

function texteDe(c: CellObject | undefined): string | null {
  const v = brut(c);
  if (v === null) return null;
  const s = String(v);
  return s.trim() === '' ? null : s;
}

function nombreDe(c: CellObject | undefined): number | string | null {
  const v = brut(c);
  if (v === null) return null;
  if (typeof v === 'number') return v;
  const s = String(v);
  return s.trim() === '' ? null : s; // le texte reste texte : zod le refusera avec la ligne
}

interface TableLue<T> {
  lignes: T[];
  premiereLigneLibre: number | null;
}

function colonnesParEntete(
  schema: SchemaTable,
  obligatoires: readonly string[],
): Map<string, number> {
  const parNom = new Map<string, number>();
  for (const c of schema.colonnes) parNom.set(c.nom, indexColonne(c.lettre));
  for (const entete of obligatoires) {
    if (!parNom.has(entete)) {
      throw new ErreurLecture(
        'entete_manquante',
        `En-tête « ${entete.replace(/\n/g, ' ')} » introuvable dans le tableau ${schema.nom}.`,
      );
    }
  }
  return parNom;
}

function lireTable<T>(
  feuille: Feuille,
  schema: SchemaTable,
  champs: readonly ChampTable[],
  entetesFormule: readonly string[],
  construire: (ligne: number, valeurs: Record<string, string | number | null>) => unknown,
  valider: (candidat: unknown) => { ok: true; valeur: T } | { ok: false; detail: string },
): TableLue<T> {
  const colonnes = colonnesParEntete(schema, [...champs.map((c) => c.entete), ...entetesFormule]);

  // Colonnes de saisie uniquement : une colonne à formule n'est jamais lue.
  const lues = champs.map((c) => {
    const index = colonnes.get(c.entete) as number;
    const colonne = schema.colonnes.find((x) => x.nom === c.entete);
    if (colonne?.formule === true) {
      throw new ErreurLecture(
        'entete_manquante',
        `La colonne « ${c.entete.replace(/\n/g, ' ')} » porte une formule : elle ne peut pas servir de saisie.`,
      );
    }
    return { ...c, index };
  });

  const lignes: T[] = [];
  let derniereSaisie = schema.premiereLigne - 1;
  const fin = Math.min(schema.derniereLigne, feuille['!data']?.length ?? 0);
  for (let r = schema.premiereLigne; r <= fin; r++) {
    const valeurs: Record<string, string | number | null> = {};
    let saisie = false;
    for (const c of lues) {
      const cel = cellule(feuille, r, c.index);
      const v = c.genre === 'texte' ? texteDe(cel) : nombreDe(cel);
      valeurs[c.champ] = v;
      if (v !== null) saisie = true;
    }
    if (!saisie) continue;
    derniereSaisie = r;
    const verdict = valider(construire(r, valeurs));
    if (!verdict.ok) {
      throw new ErreurLecture(
        'donnee_invalide',
        `Ligne ${r} de ${schema.feuille} : ${verdict.detail}`,
      );
    }
    lignes.push(verdict.valeur);
  }
  const suivante = derniereSaisie + 1;
  return { lignes, premiereLigneLibre: suivante > schema.derniereLigne ? null : suivante };
}

function lireListes(feuille: Feuille): Listes {
  const entetes = new Map<string, number>();
  const ligneEntete = feuille['!data']?.[0] ?? [];
  ligneEntete.forEach((c, i) => {
    const t = texteDe(c);
    if (t !== null) entetes.set(t.trim(), i);
  });
  const colonne = (nom: string): number => {
    const i = entetes.get(nom);
    if (i === undefined) {
      throw new ErreurLecture(
        'entete_manquante',
        `En-tête « ${nom} » introuvable dans l'onglet Listes.`,
      );
    }
    return i;
  };
  const cEspeces = colonne(ENTETES_LISTES.especes);
  const cCodes = colonne(ENTETES_LISTES.codes);
  const cSites = colonne(ENTETES_LISTES.sites);
  const cClients = colonne(ENTETES_LISTES.clients);
  const cCollecteurs = colonne(ENTETES_LISTES.collecteurs);
  const cLieux = colonne(ENTETES_LISTES.lieuxStockage);
  const cDestinations = colonne(ENTETES_LISTES.destinations);

  const nbLignes = feuille['!data']?.length ?? 0;
  const liste = (col: number): string[] => {
    const sortie: string[] = [];
    for (let r = 2; r <= nbLignes; r++) {
      const t = texteDe(cellule(feuille, r, col));
      if (t !== null) sortie.push(t);
    }
    return sortie;
  };
  const especes: Listes['especes'] = [];
  for (let r = 2; r <= nbLignes; r++) {
    const nom = texteDe(cellule(feuille, r, cEspeces));
    if (nom !== null) especes.push({ nomLatin: nom, code: texteDe(cellule(feuille, r, cCodes)) });
  }
  const resultat = {
    especes,
    sites: liste(cSites),
    clients: liste(cClients),
    collecteurs: liste(cCollecteurs),
    lieuxStockage: liste(cLieux),
    destinations: liste(cDestinations),
  };
  const verdict = schemaListes.safeParse(resultat);
  if (!verdict.success) {
    throw new ErreurLecture('donnee_invalide', `Onglet Listes : ${verdict.error.message}`);
  }
  return verdict.data;
}

function verdictZod<T>(
  r:
    | { success: true; data: T }
    | { success: false; error: { issues: readonly { path: PropertyKey[]; message: string }[] } },
): { ok: true; valeur: T } | { ok: false; detail: string } {
  if (r.success) return { ok: true, valeur: r.data };
  const premier = r.error.issues[0];
  const detail =
    premier === undefined
      ? 'valeur invalide'
      : `${premier.path.map(String).join('.')} : ${premier.message}`;
  return { ok: false, detail };
}

export async function lireClasseur(bytes: Uint8Array): Promise<Classeur> {
  const zip = await ouvrirClasseur(bytes);
  const schemas = lireSchemas(zip);

  // SheetJS en lecture seule, chargé à la demande (chunk séparé).
  const XLSX = await import('xlsx');
  const classeur = XLSX.read(bytes, {
    type: 'array',
    cellDates: false,
    cellFormula: false,
    cellHTML: false,
    cellStyles: false,
    dense: true,
    sheets: ['Listes', schemas.stock.feuille, schemas.sorties.feuille],
  });
  const feuille = (nom: string): Feuille => {
    const f = classeur.Sheets[nom];
    if (f === undefined) {
      throw new ErreurLecture(
        'partie_absente',
        `L'onglet « ${nom} » est introuvable dans le classeur.`,
      );
    }
    return f;
  };

  const listes = lireListes(feuille('Listes'));

  const stock = lireTable<Lot>(
    feuille(schemas.stock.feuille),
    schemas.stock,
    CHAMPS_STOCK,
    ENTETES_FORMULE_STOCK,
    (ligne, v) => ({ ligne, ...v, numeroLot: v['numeroLot'] ?? '' }),
    (x) => verdictZod(schemaLot.safeParse(x)),
  );
  const sorties = lireTable<Sortie>(
    feuille(schemas.sorties.feuille),
    schemas.sorties,
    CHAMPS_SORTIES,
    ENTETES_FORMULE_SORTIES,
    (ligne, v) => ({ ligne, ...v, numeroLot: v['numeroLot'] ?? '' }),
    (x) => verdictZod(schemaSortie.safeParse(x)),
  );

  const resultat = {
    listes,
    lots: stock.lignes,
    sorties: sorties.lignes,
    schemas,
    premiereLigneLibre: { stock: stock.premiereLigneLibre, sorties: sorties.premiereLigneLibre },
  };
  const verdict = schemaClasseur.safeParse(resultat);
  if (!verdict.success) {
    throw new ErreurLecture('donnee_invalide', `Classeur invalide : ${verdict.error.message}`);
  }
  return verdict.data;
}
