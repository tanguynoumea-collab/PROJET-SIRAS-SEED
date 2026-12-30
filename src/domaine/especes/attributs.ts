// Attributs des espèces (D-01, D-02) : projection pure des lignes de TabEspeces, en-têtes et formats
// pris dans SPEC_V2. Rien ici ne lève : un contenu inattendu devient « illisible ».
import { tableV2, type FormatV2 } from '../modele/colonnesV2';
import type { Attribut, AttributsEspece } from '../modele/typesV2';
import type { CelluleAvecFormule, CelluleEnErreur, LigneLue, ValeurLue } from '../xlsx/tables';

export const CLES_ATTRIBUTS = [
  'famille',
  'port',
  'endemisme',
  'milieu',
  'typeGraine',
  'dureeConservation',
  'seuilMinimal',
] as const;
export type CleAttribut = (typeof CLES_ATTRIBUTS)[number];

function colonne(cle: string): { entete: string; format: FormatV2 } {
  const c = tableV2('TabEspeces').colonnes.find((x) => x.cle === cle);
  if (c === undefined) throw new Error(`Colonne ${cle} absente de TabEspeces dans SPEC_V2.`);
  return c;
}

/** En-têtes des sept attributs, et lecture de TabEspeces qui les prend cellule par cellule (D-08). */
export const ENTETES_ATTRIBUTS: readonly string[] = CLES_ATTRIBUTS.map(
  (cle) => colonne(cle).entete,
);
export const LECTURE_ESPECES = { TabEspeces: ENTETES_ATTRIBUTS };

function texteLu(v: string | number | boolean): string {
  if (typeof v === 'boolean') return v ? 'VRAI' : 'FAUX';
  return typeof v === 'number' ? String(v).replace('.', ',') : v;
}

const nonRenseigne = { etat: 'non_renseigne' } as const;

function lireTexteAttribut(v: ValeurLue): Attribut<string> {
  if (v === null) return nonRenseigne;
  if (typeof v === 'string') return { etat: 'renseigne', valeur: v };
  return { etat: 'illisible', texte: texteLu(v) };
}

/** Nombre strictement positif ; entier exigé pour le format 'entier'. */
function lireNombreAttribut(v: ValeurLue, format: FormatV2): Attribut<number> {
  if (v === null) return nonRenseigne;
  if (typeof v === 'number' && v > 0) {
    const admis = format === 'entier' ? Number.isInteger(v) : Number.isFinite(v);
    if (admis) return { etat: 'renseigne', valeur: v };
  }
  return { etat: 'illisible', texte: texteLu(v) };
}

export function projeterAttributs(
  lignes: readonly LigneLue[],
  erreurs: readonly CelluleEnErreur[] = [],
  formules: readonly CelluleAvecFormule[] = [],
): AttributsEspece[] {
  // Une cellule en erreur vaut `null` dans les valeurs : sans cet index, elle passerait pour vide.
  const enErreur = new Map<string, string>();
  for (const e of erreurs) {
    if (e.table === 'TabEspeces') enErreur.set(`${e.ligne}|${e.entete}`, e.code);
  }
  const aFormule = new Set<string>();
  for (const f of formules) {
    if (f.table === 'TabEspeces') aFormule.add(`${f.ligne}|${f.entete}`);
  }
  const colCode = colonne('code');
  const colEspece = colonne('espece');

  const sortie: AttributsEspece[] = [];
  for (const l of lignes) {
    const nom = l.valeurs[colEspece.entete] ?? null;
    if (nom === null) continue;

    const attribut = <T>(
      cle: CleAttribut,
      lire: (v: ValeurLue, format: FormatV2) => Attribut<T>,
    ): Attribut<T> => {
      const { entete, format } = colonne(cle);
      const erreur = enErreur.get(`${l.ligne}|${entete}`);
      const v = l.valeurs[entete] ?? null;
      if (aFormule.has(`${l.ligne}|${entete}`)) {
        const texte = erreur ?? (v === null ? '' : texteLu(v));
        return { etat: 'illisible', texte, formule: true };
      }
      if (erreur !== undefined) return { etat: 'illisible', texte: erreur };
      return lire(v, format);
    };

    const code = l.valeurs[colCode.entete] ?? null;
    sortie.push({
      ligne: l.ligne,
      code: code === null ? null : String(code),
      espece: String(nom),
      famille: attribut('famille', lireTexteAttribut),
      port: attribut('port', lireTexteAttribut),
      endemisme: attribut('endemisme', lireTexteAttribut),
      milieu: attribut('milieu', lireTexteAttribut),
      typeGraine: attribut('typeGraine', lireTexteAttribut),
      dureeConservation: attribut('dureeConservation', lireNombreAttribut),
      seuilMinimal: attribut('seuilMinimal', lireNombreAttribut),
    });
  }
  return sortie;
}

/** Vrai dès qu'un attribut est renseigné (D-12) ; un illisible ne compte pas. */
export function estRenseignee(a: AttributsEspece): boolean {
  return CLES_ATTRIBUTS.some((cle) => a[cle].etat === 'renseigne');
}

export function compterEspecesRenseignees(l: readonly AttributsEspece[]): number {
  return l.filter(estRenseignee).length;
}

/**
 * Fiches de la base `actuelle` dont une valeur changerait en revenant à `version` : corrigée,
 * ajoutée ou vidée depuis. Compter les espèces renseignées ne verrait pas une correction.
 */
export function compterFichesDefaites(
  version: readonly AttributsEspece[],
  actuelle: readonly AttributsEspece[],
): number {
  // L'app ne déplace jamais une ligne de TabEspeces : ligne et nom désignent la même espèce.
  const cle = (a: AttributsEspece): string => `${a.ligne}|${a.espece}`;
  const contenu = (a: AttributsEspece | undefined): string =>
    CLES_ATTRIBUTS.map((c) => JSON.stringify(a?.[c] ?? nonRenseigne)).join('|');
  const parCle = new Map(version.map((a) => [cle(a), a]));
  return actuelle.filter((a) => contenu(a) !== contenu(parCle.get(cle(a)))).length;
}
