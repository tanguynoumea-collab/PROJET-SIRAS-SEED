// Écriture chirurgicale d'une ligne dans le XML d'une feuille (D-06, D-07, D-08).
// Fonction pure sur chaînes : aucun zip, aucun DOM. Seules les cellules de saisie vides de la
// première ligne libre sont remplacées ; tout le reste de la feuille reste identique octet pour octet.
// Expressions régulières bornées, écrites avec [0-9] (jamais \d).
import {
  COLONNES_FORMULE_SORTIES,
  COLONNES_FORMULE_STOCK,
  COLONNES_SAISIE_SORTIES,
  COLONNES_SAISIE_STOCK,
  ENTETES_SORTIES,
  ENTETES_STOCK,
} from '../modele/colonnes';
import type { SchemaTable, ValeurCellule } from '../modele/types';

export interface Patch {
  cellule: string;
  avant: string;
  apres: string;
}

export type CodeErreurEcriture =
  | 'colonne_formule'
  | 'colonne_non_saisissable'
  | 'colonne_inconnue'
  | 'desaccord_colonnes'
  | 'cellule_non_vide'
  | 'cellule_introuvable'
  | 'occurrences_multiples'
  | 'lignes_epuisees'
  | 'valeur_invalide'
  | 'integrite'
  | 'relecture';

/** Erreur d'écriture : le code permet à l'interface de choisir le message. */
export class ErreurEcriture extends Error {
  readonly code: CodeErreurEcriture;

  constructor(code: CodeErreurEcriture, message: string) {
    super(message);
    this.name = 'ErreurEcriture';
    this.code = code;
  }
}

/** Retire les caractères interdits en XML 1.0 (y compris les demi-paires surrogates isolées). */
export function nettoyerTexte(s: string): string {
  let sortie = '';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const suivant = s.charCodeAt(i + 1);
      if (suivant >= 0xdc00 && suivant <= 0xdfff) {
        sortie += s.slice(i, i + 2);
        i++;
      }
      continue;
    }
    if (c >= 0xdc00 && c <= 0xdfff) continue;
    if (c === 0x9 || c === 0xa || c === 0xd) sortie += s.charAt(i);
    else if (c >= 0x20 && c <= 0xfffd) sortie += s.charAt(i);
  }
  return sortie;
}

/** Texte prêt à être placé entre `<t>` et `</t>`. */
export function echapperTexteXml(s: string): string {
  return nettoyerTexte(s)
    .replace(/_(x[0-9A-Fa-f]{4}_)/g, '_x005F_$1')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/\r/g, '&#13;');
}

/** Nombre en notation décimale simple ; jamais d'exponentielle ni de valeur non finie. */
export function formaterNombre(n: number): string {
  if (!Number.isFinite(n)) {
    throw new ErreurEcriture('valeur_invalide', `Nombre invalide : ${String(n)}.`);
  }
  const texte = String(n === 0 ? 0 : n);
  if (/[eE]/.test(texte)) {
    throw new ErreurEcriture(
      'valeur_invalide',
      `Le nombre ${texte} ne peut pas être écrit en notation décimale simple.`,
    );
  }
  return texte;
}

interface ListesFigees {
  formule: readonly string[];
  saisie: readonly string[];
}

function listesFigees(schema: SchemaTable): ListesFigees {
  return schema.nom === 'TabStock'
    ? { formule: COLONNES_FORMULE_STOCK, saisie: COLONNES_SAISIE_STOCK }
    : { formule: COLONNES_FORMULE_SORTIES, saisie: COLONNES_SAISIE_SORTIES };
}

function enteteNumeroLot(schema: SchemaTable): string {
  return schema.nom === 'TabStock' ? ENTETES_STOCK.numeroLot : ENTETES_SORTIES.numeroLot;
}

/** Contrôle D-07 : les colonnes à formule détectées doivent être exactement la liste figée. */
function verifierAccordColonnes(schema: SchemaTable, figees: ListesFigees): void {
  const detectees = schema.colonnes
    .filter((c) => c.formule)
    .map((c) => c.lettre)
    .sort();
  const attendues = [...figees.formule].sort();
  if (detectees.length !== attendues.length || detectees.some((l, i) => l !== attendues[i])) {
    throw new ErreurEcriture(
      'desaccord_colonnes',
      `Les colonnes à formule du tableau ${schema.nom} (${detectees.join(', ')}) ne correspondent pas à celles attendues (${attendues.join(', ')}) : le classeur a été modifié, l'écriture est refusée.`,
    );
  }
}

/** Dernière ligne contenant une saisie dans les colonnes de saisie ; `premiereLigne - 1` si aucune. */
function derniereLigneSaisie(
  xml: string,
  schema: SchemaTable,
  colonnesSaisie: readonly string[],
): number {
  let max = schema.premiereLigne - 1;
  const saisie = new Set(colonnesSaisie);
  for (const m of xml.matchAll(
    /<c r="([A-Z]{1,3})([0-9]{1,7})"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,
  )) {
    const lettre = m[1];
    const contenu = m[4];
    if (lettre === undefined || contenu === undefined || !saisie.has(lettre)) continue;
    const ligne = Number(m[2]);
    if (ligne < schema.premiereLigne || ligne > schema.derniereLigne || ligne <= max) continue;
    if (/<v>[^<]+<\/v>/.test(contenu) || /<t(?: [^>]*)?>[^<]+<\/t>/.test(contenu)) max = ligne;
  }
  return max;
}

interface CelluleTrouvee {
  debut: number;
  fin: number;
  element: string;
}

/** Localise l'unique élément `<c r="REF"…>` ; refuse l'absence et la multiplicité. */
function localiserCellule(xml: string, ref: string): CelluleTrouvee {
  const sonde = `<c r="${ref}"`;
  const positions: number[] = [];
  let i = xml.indexOf(sonde);
  while (i >= 0) {
    const suite = xml[i + sonde.length];
    if (suite === ' ' || suite === '>' || suite === '/') positions.push(i);
    i = xml.indexOf(sonde, i + sonde.length);
  }
  if (positions.length === 0) {
    throw new ErreurEcriture('cellule_introuvable', `La cellule ${ref} est introuvable.`);
  }
  if (positions.length > 1) {
    throw new ErreurEcriture(
      'occurrences_multiples',
      `La cellule ${ref} apparaît ${positions.length} fois : l'écriture est refusée.`,
    );
  }
  const debut = positions[0] as number;
  const finBalise = xml.indexOf('>', debut);
  if (finBalise < 0) {
    throw new ErreurEcriture('cellule_introuvable', `La cellule ${ref} est mal formée.`);
  }
  let fin = finBalise + 1;
  if (xml[finBalise - 1] !== '/') {
    const fermeture = xml.indexOf('</c>', finBalise);
    if (fermeture < 0) {
      throw new ErreurEcriture('cellule_introuvable', `La cellule ${ref} est mal formée.`);
    }
    fin = fermeture + 4;
  }
  return { debut, fin, element: xml.slice(debut, fin) };
}

function construireCellule(ref: string, style: string | undefined, v: ValeurCellule): string {
  const attrStyle = style === undefined ? '' : ` s="${style}"`;
  switch (v.type) {
    case 'texte': {
      const propre = nettoyerTexte(v.valeur);
      if (propre.trim() === '') {
        throw new ErreurEcriture('valeur_invalide', `Le texte de la cellule ${ref} est vide.`);
      }
      const preserve = /^[ \t\r\n]|[ \t\r\n]$/.test(propre) ? ' xml:space="preserve"' : '';
      return `<c r="${ref}"${attrStyle} t="inlineStr"><is><t${preserve}>${echapperTexteXml(propre)}</t></is></c>`;
    }
    case 'nombre':
      return `<c r="${ref}"${attrStyle}><v>${formaterNombre(v.valeur)}</v></c>`;
    case 'date':
      return `<c r="${ref}"${attrStyle}><v>${formaterNombre(v.serie)}</v></c>`;
  }
}

export function ecrireLigne(
  xmlFeuille: string,
  schema: SchemaTable,
  valeurs: Readonly<Record<string, ValeurCellule>>,
): { xml: string; ligne: number; patchs: Patch[] } {
  const figees = listesFigees(schema);
  verifierAccordColonnes(schema, figees);

  const cles = Object.keys(valeurs);
  if (cles.length === 0) {
    throw new ErreurEcriture('valeur_invalide', 'Aucune valeur à écrire.');
  }
  const aEcrire: { lettre: string; valeur: ValeurCellule }[] = [];
  for (const nom of cles) {
    const colonne = schema.colonnes.find((c) => c.nom === nom);
    const valeur = valeurs[nom] as ValeurCellule;
    if (colonne === undefined) {
      throw new ErreurEcriture('colonne_inconnue', `La colonne « ${nom} » n'existe pas.`);
    }
    if (colonne.formule) {
      throw new ErreurEcriture(
        'colonne_formule',
        `La colonne « ${nom} » est calculée par le classeur : l'app n'y écrit jamais.`,
      );
    }
    if (!figees.saisie.includes(colonne.lettre)) {
      throw new ErreurEcriture(
        'colonne_non_saisissable',
        `La colonne « ${nom} » n'est pas une colonne de saisie.`,
      );
    }
    if (nom === enteteNumeroLot(schema) && valeur.type !== 'texte') {
      throw new ErreurEcriture(
        'valeur_invalide',
        'Le numéro de lot doit toujours être écrit en texte.',
      );
    }
    aEcrire.push({ lettre: colonne.lettre, valeur });
  }

  const cible = derniereLigneSaisie(xmlFeuille, schema, figees.saisie) + 1;
  if (cible > schema.derniereLigne) {
    throw new ErreurEcriture(
      'lignes_epuisees',
      `Les lignes préparées du tableau ${schema.nom} sont épuisées : il faut préparer de nouvelles lignes.`,
    );
  }

  // Phase de contrôle complète avant toute modification.
  const remplacements: { debut: number; fin: number; patch: Patch }[] = [];
  for (const { lettre, valeur } of aEcrire) {
    const ref = `${lettre}${cible}`;
    const trouvee = localiserCellule(xmlFeuille, ref);
    const forme = new RegExp(`^<c r="${ref}"(?: s="([0-9]+)")?(?:/>|></c>)$`).exec(trouvee.element);
    if (forme === null) {
      throw new ErreurEcriture(
        'cellule_non_vide',
        `La cellule ${ref} n'est pas vide : l'écriture est refusée.`,
      );
    }
    const apres = construireCellule(ref, forme[1], valeur);
    remplacements.push({
      debut: trouvee.debut,
      fin: trouvee.fin,
      patch: { cellule: ref, avant: trouvee.element, apres },
    });
  }

  // Application de la fin vers le début : les positions restent valides.
  const tries = [...remplacements].sort((a, b) => b.debut - a.debut);
  let xml = xmlFeuille;
  for (const r of tries) xml = xml.slice(0, r.debut) + r.patch.apres + xml.slice(r.fin);
  return { xml, ligne: cible, patchs: remplacements.map((r) => r.patch) };
}

/** Patch inverse : redonne la feuille d'origine à l'identique. */
export function annulerPatchs(xml: string, patchs: readonly Patch[]): string {
  let courant = xml;
  for (const p of [...patchs].reverse()) {
    const premier = courant.indexOf(p.apres);
    if (premier < 0 || courant.indexOf(p.apres, premier + 1) >= 0) {
      throw new ErreurEcriture(
        'integrite',
        `Impossible d'annuler l'écriture de ${p.cellule} : le patch n'est pas unique ou a disparu.`,
      );
    }
    courant = courant.slice(0, premier) + p.avant + courant.slice(premier + p.apres.length);
  }
  return courant;
}
