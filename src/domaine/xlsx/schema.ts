// Résolution des feuilles et des tableaux par les relations OOXML (jamais par numéro de feuille).
// Expressions régulières bornées, écrites avec [0-9] ; aucune API DOM (domaine testé en node).
import type { ColonneTable, NomTable, SchemaTable } from '../modele/types';
import { ErreurLecture } from './erreurs';
import { lireTexte, type ZipClasseur } from './zip';

/** Décode les entités XML usuelles d'une valeur d'attribut. */
function decoderEntites(texte: string): string {
  return texte.replace(/&(#x[0-9A-Fa-f]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_, e: string) => {
    switch (e) {
      case 'amp':
        return '&';
      case 'lt':
        return '<';
      case 'gt':
        return '>';
      case 'quot':
        return '"';
      case 'apos':
        return "'";
      default:
        return e.startsWith('#x')
          ? String.fromCodePoint(parseInt(e.slice(2), 16))
          : String.fromCodePoint(parseInt(e.slice(1), 10));
    }
  });
}

/** Décode un nom OOXML : `_xHHHH_` devient le caractère correspondant. */
export function decoderNomOoxml(nom: string): string {
  return nom.replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
}

function attributs(balise: string): Record<string, string> {
  const sortie: Record<string, string> = {};
  for (const m of balise.matchAll(/([A-Za-z_:][-A-Za-z0-9_:.]*)="([^"]*)"/g)) {
    const nom = m[1];
    const valeur = m[2];
    if (nom !== undefined && valeur !== undefined) sortie[nom] = decoderEntites(valeur);
  }
  return sortie;
}

/** Chemin cible d'une relation, résolu par rapport au dossier de la partie source. */
function resoudreCible(dossierSource: string, cible: string): string {
  if (cible.startsWith('/')) return cible.slice(1);
  const segments = dossierSource === '' ? [] : dossierSource.split('/');
  for (const s of cible.split('/')) {
    if (s === '..') segments.pop();
    else if (s !== '.' && s !== '') segments.push(s);
  }
  return segments.join('/');
}

function dossierDe(chemin: string): string {
  const i = chemin.lastIndexOf('/');
  return i < 0 ? '' : chemin.slice(0, i);
}

function relations(
  zip: ZipClasseur,
  cheminRels: string,
): Map<string, { type: string; cible: string }> {
  const sortie = new Map<string, { type: string; cible: string }>();
  if (!zip.parties.has(cheminRels)) return sortie;
  const xml = lireTexte(zip, cheminRels);
  // Le dossier source d'une relation est le parent du dossier _rels.
  const dossierRels = dossierDe(cheminRels);
  const dossierSource = dossierDe(dossierRels);
  for (const m of xml.matchAll(/<Relationship\s[^>]*?\/>/g)) {
    const a = attributs(m[0]);
    if (a['Id'] !== undefined && a['Target'] !== undefined) {
      sortie.set(a['Id'], {
        type: a['Type'] ?? '',
        cible: resoudreCible(dossierSource, a['Target']),
      });
    }
  }
  return sortie;
}

export function indexColonne(lettres: string): number {
  let n = 0;
  for (const c of lettres) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

export function lettreColonne(index: number): string {
  let n = index + 1;
  let sortie = '';
  while (n > 0) {
    const reste = (n - 1) % 26;
    sortie = String.fromCharCode(65 + reste) + sortie;
    n = Math.floor((n - 1) / 26);
  }
  return sortie;
}

/** XML de la ligne `numero` d'une feuille, ou null si elle n'existe pas. */
function xmlLigne(feuille: string, numero: number): string | null {
  const debut = feuille.indexOf(`<row r="${numero}" `);
  if (debut < 0) return null;
  const finBalise = feuille.indexOf('>', debut);
  if (finBalise < 0) return null;
  if (feuille[finBalise - 1] === '/') return feuille.slice(debut, finBalise + 1);
  const fin = feuille.indexOf('</row>', finBalise);
  return fin < 0 ? null : feuille.slice(debut, fin + 6);
}

/** Références (« C5 ») des cellules qui portent une formule, dans un fragment ou une feuille. */
export function cellulesAvecFormule(feuille: string): Set<string> {
  const sortie = new Set<string>();
  for (const m of feuille.matchAll(/<c r="([A-Z]+[0-9]+)"[^>]*?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const ref = m[1];
    const contenu = m[2];
    if (ref !== undefined && contenu !== undefined && /<f[ >/]/.test(contenu)) sortie.add(ref);
  }
  return sortie;
}

/** Lettres des colonnes dont la cellule de la ligne porte une formule. */
function colonnesAvecFormule(feuille: string, ligne: number): Set<string> {
  const xml = xmlLigne(feuille, ligne);
  if (xml === null) return new Set();
  return new Set([...cellulesAvecFormule(xml)].map((ref) => ref.replace(/[0-9]+$/, '')));
}

interface TableTrouvee {
  feuille: string;
  cheminFeuille: string;
  cheminTable: string;
  xml: string;
}

function parcourirTables(zip: ZipClasseur): TableTrouvee[] {
  const workbook = lireTexte(zip, 'xl/workbook.xml');
  const relsClasseur = relations(zip, 'xl/_rels/workbook.xml.rels');
  const sortie: TableTrouvee[] = [];
  for (const m of workbook.matchAll(/<sheet\s[^>]*?\/>/g)) {
    const a = attributs(m[0]);
    const nom = a['name'];
    const rid = a['r:id'];
    if (nom === undefined || rid === undefined) continue;
    const rel = relsClasseur.get(rid);
    if (rel === undefined) continue;
    const cheminFeuille = rel.cible;
    const dossier = dossierDe(cheminFeuille);
    const base = cheminFeuille.slice(dossier.length + 1);
    const relsFeuille = relations(zip, `${dossier}/_rels/${base}.rels`);
    for (const r of relsFeuille.values()) {
      if (!r.type.endsWith('/table')) continue;
      if (!zip.parties.has(r.cible)) continue;
      sortie.push({
        feuille: nom,
        cheminFeuille,
        cheminTable: r.cible,
        xml: lireTexte(zip, r.cible),
      });
    }
  }
  return sortie;
}

export interface ColonneTableGenerique {
  entete: string;
  lettre: string;
  index: number;
  calculee: boolean;
  formule: string | null;
}

export interface SchemaTableGenerique {
  nom: string;
  feuille: string;
  cheminFeuille: string;
  cheminTable: string;
  ref: string;
  premiereLigne: number;
  derniereLigne: number;
  colonnes: ColonneTableGenerique[];
}

/** Analyse d'un tableau trouvé (commune à la lecture v1 et à la lecture générique). */
function analyserTable(zip: ZipClasseur, t: TableTrouvee): SchemaTableGenerique | null {
  const racine = /<table\s[^>]*>/.exec(t.xml);
  const attrs = racine === null ? {} : attributs(racine[0]);
  const nom = attrs['name'];
  const ref = attrs['ref'];
  const bornes = ref === undefined ? null : /^([A-Z]+)([0-9]+):([A-Z]+)([0-9]+)$/.exec(ref);
  if (nom === undefined || ref === undefined || bornes === null) return null;
  const debutCol = indexColonne(bornes[1] ?? 'A');
  const premiereLigne = Number(bornes[2]) + 1;
  const derniereLigne = Number(bornes[4]);
  const avecFormule = colonnesAvecFormule(lireTexte(zip, t.cheminFeuille), premiereLigne);

  const colonnes: ColonneTableGenerique[] = [];
  let i = 0;
  for (const m of t.xml.matchAll(/<tableColumn\s([^>]*?)(?:\/>|>([\s\S]*?)<\/tableColumn>)/g)) {
    const a = attributs(m[1] ?? '');
    const nomBrut = a['name'];
    if (nomBrut === undefined) continue;
    const lettre = lettreColonne(debutCol + i);
    const f = /<calculatedColumnFormula[^>]*>([\s\S]*?)<\/calculatedColumnFormula>/.exec(
      m[2] ?? '',
    );
    colonnes.push({
      entete: decoderNomOoxml(nomBrut),
      lettre,
      index: indexColonne(lettre),
      calculee: (m[2] ?? '').includes('calculatedColumnFormula') || avecFormule.has(lettre),
      formule: f?.[1] === undefined ? null : decoderEntites(f[1]),
    });
    i++;
  }
  return {
    nom,
    feuille: t.feuille,
    cheminFeuille: t.cheminFeuille,
    cheminTable: t.cheminTable,
    ref,
    premiereLigne,
    derniereLigne,
    colonnes,
  };
}

/** Tous les tableaux du classeur : ordre des feuilles, puis ordre des relations. */
export function lireSchemasTables(zip: ZipClasseur): SchemaTableGenerique[] {
  const sortie: SchemaTableGenerique[] = [];
  for (const t of parcourirTables(zip)) {
    const s = analyserTable(zip, t);
    if (s !== null) sortie.push(s);
  }
  return sortie;
}

function construireSchema(zip: ZipClasseur, nom: NomTable, tables: TableTrouvee[]): SchemaTable {
  const t = tables.find((x) => {
    const racine = /<table\s[^>]*>/.exec(x.xml);
    return racine !== null && attributs(racine[0])['name'] === nom;
  });
  if (t === undefined) {
    throw new ErreurLecture('table_absente', `Le tableau ${nom} est introuvable dans le classeur.`);
  }
  const g = analyserTable(zip, t);
  if (g === null) {
    throw new ErreurLecture('table_absente', `Le tableau ${nom} n'a pas de plage lisible.`);
  }
  const colonnes: ColonneTable[] = g.colonnes.map((c) => ({
    nom: c.entete,
    lettre: c.lettre,
    formule: c.calculee,
  }));
  return {
    nom,
    feuille: g.feuille,
    cheminFeuille: g.cheminFeuille,
    cheminTable: g.cheminTable,
    ref: g.ref,
    premiereLigne: g.premiereLigne,
    derniereLigne: g.derniereLigne,
    colonnes,
  };
}

export function lireSchemas(zip: ZipClasseur): { stock: SchemaTable; sorties: SchemaTable } {
  const tables = parcourirTables(zip);
  return {
    stock: construireSchema(zip, 'TabStock', tables),
    sorties: construireSchema(zip, 'TabSorties', tables),
  };
}
