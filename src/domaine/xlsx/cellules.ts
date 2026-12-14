// Primitives d'écriture XML partagées par l'écriture v1 (ecriture.ts) et v2 (ecritureV2.ts).
// Fonctions pures sur chaînes : aucun zip, aucun DOM. Expressions régulières écrites avec [0-9] (jamais \d).
import type { ValeurCellule } from '../modele/types';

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
  | 'relecture'
  | 'ligne_introuvable'
  | 'identifiant_ambigu'
  | 'precondition_echouee'
  | 'colonne_non_completable';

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

export interface CelluleTrouvee {
  debut: number;
  fin: number;
  element: string;
}

/** Localise l'unique élément `<c r="REF"…>` ; refuse l'absence et la multiplicité. */
export function localiserCellule(xml: string, ref: string): CelluleTrouvee {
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

export function construireCellule(
  ref: string,
  style: string | undefined,
  v: ValeurCellule,
): string {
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
