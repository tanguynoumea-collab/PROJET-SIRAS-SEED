// Seule opération de l'app qui réécrit une cellule remplie (ESP-02, ESP-03).
//
// Elle est à part de l'écriture des lots, et n'a aucun paramètre de table : une erreur d'appel ne doit
// jamais pouvoir réécrire une masse. Les colonnes admises sont celles que SPEC_V2 marque `modifiable`
// dans TabEspeces, la ligne est reconnue par son numéro, son code et son nom, et chaque valeur d'avant
// doit être encore celle du classeur (D-01, D-03). Tout doute refuse l'ensemble, et rien n'est écrit.
import { LECTURE_ESPECES, projeterAttributs, type CleAttribut } from '../especes/attributs';
import {
  attributApres,
  estFormule,
  memeAttribut,
  type ChampModifie,
  type ModificationEspece,
} from '../especes/modification';
import { tableV2 } from '../modele/colonnesV2';
import type { ValeurCellule } from '../modele/types';
import type { AttributsEspece } from '../modele/typesV2';
import {
  ErreurEcriture,
  annulerPatchs,
  construireCellule,
  localiserCellule,
  nettoyerTexte,
  type Patch,
} from './cellules';
import { typeConforme } from './ecritureV2';
import { MESSAGE_FORMAT_ANCIEN } from './erreurs';
import { finaliserEcriture } from './finEcriture';
import { detecterFormat } from './format';
import { lireSchemasTables, type SchemaTableGenerique } from './schema';
import { lireTables, type LigneLue } from './tables';
import { lireTexte, ouvrirClasseur, type ZipClasseur } from './zip';

export const MESSAGE_CASE_FORMULE = 'Cette case contient une formule : corrigez-la dans Excel';
export const MESSAGE_VALEUR_CHANGEE =
  "Cette valeur a changé depuis l'ouverture : vérifiez-la, puis enregistrez de nouveau";

const TABLE = 'TabEspeces';

/**
 * Remplace le contenu de cellules existantes, style gardé ; null = vider. Pure, sur la chaîne de la
 * feuille. ATTENTION : elle réécrit n'importe quelle cellule sans précondition. Elle n'est exportée
 * que pour les tests de propriétés ; le seul appelant permis est `modifierEspece`.
 */
export function remplacerCellules(
  xml: string,
  valeurs: ReadonlyMap<string, ValeurCellule | null>,
): { xml: string; patchs: Patch[] } {
  // Toutes les cellules sont contrôlées avant que la première soit remplacée.
  const remplacements = [...valeurs].map(([ref, valeur]) => {
    const { debut, fin, element } = localiserCellule(xml, ref);
    if (/<f[ />]/.test(element)) {
      throw new ErreurEcriture('colonne_formule', MESSAGE_CASE_FORMULE);
    }
    const ouvrante = element.slice(0, element.indexOf('>') + 1);
    const style = / s="([0-9]+)"/.exec(ouvrante)?.[1];
    const apres =
      valeur === null
        ? `<c r="${ref}"${style === undefined ? '' : ` s="${style}"`}/>`
        : construireCellule(ref, style, valeur);
    return { debut, fin, patch: { cellule: ref, avant: element, apres } };
  });
  // De la fin vers le début : les positions restent valides.
  let resultat = xml;
  for (const r of [...remplacements].sort((a, b) => b.debut - a.debut)) {
    resultat = resultat.slice(0, r.debut) + r.patch.apres + resultat.slice(r.fin);
  }
  return { xml: resultat, patchs: remplacements.map((r) => r.patch) };
}

interface Champ extends ChampModifie {
  cle: CleAttribut;
  entete: string;
}

/** Colonnes permises et valeurs admises, contrôlées à l'exécution avant d'ouvrir le classeur. */
function controlerChamps(m: ModificationEspece): Champ[] {
  const entrees = Object.entries(m.champs) as [string, ChampModifie | undefined][];
  if (entrees.length === 0) {
    throw new ErreurEcriture('valeur_invalide', 'Aucune valeur à écrire.');
  }
  return entrees.map(([cle, champ]) => {
    const colonne = tableV2(TABLE).colonnes.find((c) => c.cle === cle);
    if (colonne?.modifiable !== true) {
      throw new ErreurEcriture(
        'colonne_non_saisissable',
        `La colonne « ${colonne?.entete ?? cle} » ne se modifie pas depuis l'app.`,
      );
    }
    const invalide = new ErreurEcriture(
      'valeur_invalide',
      `La valeur de la colonne « ${colonne.entete} » n'est pas admise.`,
    );
    if (champ === undefined) throw invalide;
    const v = champ.apres;
    if (v !== null) {
      if (!typeConforme(colonne.format, v)) throw invalide;
      if (v.type === 'nombre' && !(Number.isFinite(v.valeur) && v.valeur > 0)) throw invalide;
      if (v.type === 'texte' && nettoyerTexte(v.valeur).trim() === '') throw invalide;
    }
    return { cle: cle as CleAttribut, entete: colonne.entete, avant: champ.avant, apres: v };
  });
}

/** Le tableau des espèces d'un classeur au format 2, en-têtes et ordre de SPEC_V2. */
function schemaEspeces(zip: ZipClasseur): SchemaTableGenerique {
  if (detecterFormat(zip) !== 'v2') {
    throw new ErreurEcriture('desaccord_colonnes', MESSAGE_FORMAT_ANCIEN);
  }
  const schema = lireSchemasTables(zip).find((s) => s.nom === TABLE);
  // Noms et ordre seulement : une formule en première ligne classe la colonne « calculée », et la
  // table doit rester modifiable ailleurs (D-08).
  const attendu = tableV2(TABLE).colonnes.map((c) => c.entete);
  if (
    schema === undefined ||
    schema.colonnes.length !== attendu.length ||
    schema.colonnes.some((c, i) => c.entete !== attendu[i])
  ) {
    throw new ErreurEcriture(
      'desaccord_colonnes',
      `Les colonnes du tableau ${TABLE} ne correspondent pas au format 2 : le classeur a été modifié, l'écriture est refusée.`,
    );
  }
  return schema;
}

interface Lecture {
  lignes: LigneLue[];
  attributs: AttributsEspece[];
  /** `ligne|en-tête` → code d'erreur Excel. */
  erreurs: Map<string, string>;
  formules: Set<string>;
}

/** Même lecture que `lireClasseurV2`, pour comparer à ce que l'écran a montré. */
async function lireEspeces(bytes: Uint8Array): Promise<Lecture> {
  const lu = await lireTables(bytes, {
    tables: [TABLE],
    saisieSeulement: true,
    garderVides: true,
    parCellule: LECTURE_ESPECES,
  });
  const lignes = lu.tables.get(TABLE)?.lignes ?? [];
  return {
    lignes,
    attributs: projeterAttributs(lignes, lu.erreurs, lu.formules),
    erreurs: new Map(lu.erreurs.map((e) => [`${e.ligne}|${e.entete}`, e.code])),
    formules: new Set(lu.formules.map((f) => `${f.ligne}|${f.entete}`)),
  };
}

/** L'espèce attendue est-elle à sa ligne, et ses valeurs d'avant sont-elles encore là (D-03) ? */
function verifierPreconditions(
  lecture: Lecture,
  m: ModificationEspece,
  champs: readonly Champ[],
): void {
  const espece = lecture.attributs.find((a) => a.ligne === m.ligne);
  if (espece === undefined || espece.code !== m.code || espece.espece !== m.espece) {
    throw new ErreurEcriture(
      'ligne_introuvable',
      `L'espèce n'est plus à la ligne ${m.ligne} du tableau : relisez la base.`,
    );
  }
  for (const { cle, avant } of champs) {
    const lue = espece[cle];
    if (estFormule(lue)) throw new ErreurEcriture('colonne_formule', MESSAGE_CASE_FORMULE);
    if (!memeAttribut(avant, lue)) {
      throw new ErreurEcriture('precondition_echouee', MESSAGE_VALEUR_CHANGEE);
    }
  }
}

const memesEntrees = (
  a: ReadonlyMap<string, unknown>,
  b: ReadonlyMap<string, unknown>,
  visees: ReadonlySet<string>,
): boolean =>
  [...new Set([...a.keys(), ...b.keys()])].every(
    (k) => visees.has(k) || (a.has(k) === b.has(k) && a.get(k) === b.get(k)),
  );

/** Toute la table relue : seules les cellules visées ont changé, et portent la valeur voulue (D-05). */
function relectureConforme(
  avant: Lecture,
  apres: Lecture,
  m: ModificationEspece,
  champs: readonly Champ[],
): boolean {
  const visees = new Set(champs.map((c) => `${m.ligne}|${c.entete}`));
  const cellules = (l: Lecture) =>
    new Map(
      l.lignes.flatMap(({ ligne, valeurs }) =>
        Object.entries(valeurs).map(([entete, v]) => [`${ligne}|${entete}`, v] as const),
      ),
    );
  const marques = (l: Lecture) => new Map([...l.formules].map((k) => [k, true] as const));
  const relue = apres.attributs.find((a) => a.ligne === m.ligne);
  return (
    avant.lignes.length === apres.lignes.length &&
    avant.lignes.every((l, i) => l.ligne === apres.lignes[i]?.ligne) &&
    memesEntrees(cellules(avant), cellules(apres), visees) &&
    memesEntrees(avant.erreurs, apres.erreurs, visees) &&
    memesEntrees(marques(avant), marques(apres), new Set()) &&
    relue !== undefined &&
    relue.code === m.code &&
    relue.espece === m.espece &&
    champs.every((c) => memeAttribut(relue[c.cle], attributApres(c.apres)))
  );
}

/** Renseigne, corrige ou vide des attributs d'une espèce. Lève, sans rien rendre, au moindre écart. */
export async function modifierEspece(
  bytes: Uint8Array,
  m: ModificationEspece,
  options?: { apresEcriture?: (chemin: string, xml: string) => string },
): Promise<{ bytes: Uint8Array; cheminFeuille: string; patchs: Patch[] }> {
  const champs = controlerChamps(m);
  const zip = await ouvrirClasseur(bytes);
  const schema = schemaEspeces(zip);
  const avant = await lireEspeces(bytes);
  verifierPreconditions(avant, m, champs);

  const valeurs = new Map<string, ValeurCellule | null>();
  for (const { entete, apres } of champs) {
    const lettre = schema.colonnes.find((c) => c.entete === entete)?.lettre;
    valeurs.set(`${lettre}${m.ligne}`, apres);
  }
  const chemin = schema.cheminFeuille;
  const origine = lireTexte(zip, chemin);
  const { xml, patchs } = remplacerCellules(origine, valeurs);
  const nouveau = await finaliserEcriture(
    zip,
    new Map([[chemin, { origine, xml, patchs }]]),
    options?.apresEcriture,
  );

  // `finaliserEcriture` ne relit pas le classeur : la relecture est faite ici.
  let conforme: boolean;
  try {
    conforme =
      relectureConforme(avant, await lireEspeces(nouveau), m, champs) &&
      // Hors des cellules visées, la feuille est identique au caractère près.
      annulerPatchs(lireTexte(await ouvrirClasseur(nouveau), chemin), patchs) === origine;
  } catch {
    conforme = false;
  }
  if (!conforme) {
    throw new ErreurEcriture(
      'relecture',
      "La relecture de l'espèce ne correspond pas : l'écriture est refusée.",
    );
  }
  return { bytes: nouveau, cheminFeuille: chemin, patchs };
}
