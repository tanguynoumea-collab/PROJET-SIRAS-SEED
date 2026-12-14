// Écriture chirurgicale du format v2 : le contrat (noms, rôles, formats) est dérivé de SPEC_V2.
// Fonctions pures sur chaînes : aucun zip, aucun DOM. Seules les cellules vides stylées des premières
// lignes libres sont remplacées ; tout le reste de la feuille reste identique octet pour octet.
// Expressions régulières bornées, écrites avec [0-9] (jamais \d).
import type { ColonneV2, FormatV2, TableV2 } from '../modele/colonnesV2';
import type { ValeurCellule } from '../modele/types';
import { ErreurEcriture, construireCellule, localiserCellule, type Patch } from './cellules';
import type { SchemaTableGenerique } from './schema';

/** Les colonnes du fichier doivent suivre exactement la spécification (noms, ordre, rôles). */
export function verifierAccordV2(schema: SchemaTableGenerique, spec: TableV2): void {
  const fichier = schema.colonnes.map((c) => `${c.entete}|${c.calculee ? 'k' : 's'}`);
  const attendu = spec.colonnes.map((c) => `${c.entete}|${c.role === 'calculee' ? 'k' : 's'}`);
  if (fichier.length !== attendu.length || fichier.some((x, i) => x !== attendu[i])) {
    throw new ErreurEcriture(
      'desaccord_colonnes',
      `Les colonnes du tableau ${spec.nom} ne correspondent pas au format 2 : le classeur a été modifié, l'écriture est refusée.`,
    );
  }
}

/** Première ligne libre : après la dernière ligne portant une valeur de saisie ; null si épuisé. */
export function premiereLigneLibreV2(
  xml: string,
  schema: SchemaTableGenerique,
  spec: TableV2,
): number | null {
  verifierAccordV2(schema, spec);
  const saisie = new Set(schema.colonnes.filter((c) => !c.calculee).map((c) => c.lettre));
  let max = schema.premiereLigne - 1;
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
  const cible = max + 1;
  return cible > schema.derniereLigne ? null : cible;
}

const ATTENDU: Readonly<Record<FormatV2, string>> = {
  texte: 'un texte',
  entier: 'un nombre entier',
  decimal: 'un nombre',
  pourcentage: 'un nombre',
  date: 'une date',
};

export function typeConforme(format: FormatV2, v: ValeurCellule): boolean {
  switch (format) {
    case 'texte':
      return v.type === 'texte';
    case 'entier':
      return v.type === 'nombre' && Number.isInteger(v.valeur);
    case 'decimal':
    case 'pourcentage':
      return v.type === 'nombre';
    case 'date':
      return v.type === 'date';
  }
}

export function ecrireLignesV2(
  xml: string,
  schema: SchemaTableGenerique,
  spec: TableV2,
  lignes: readonly Readonly<Record<string, ValeurCellule>>[],
): { xml: string; lignes: number[]; patchs: Patch[] } {
  verifierAccordV2(schema, spec);
  if (lignes.length === 0 || lignes.some((l) => Object.keys(l).length === 0)) {
    throw new ErreurEcriture('valeur_invalide', 'Aucune valeur à écrire.');
  }

  // Validation des clés, des rôles et des types, avant toute recherche de ligne.
  const aEcrire: { lettre: string; valeur: ValeurCellule }[][] = [];
  for (const valeurs of lignes) {
    const ligne: { lettre: string; valeur: ValeurCellule }[] = [];
    for (const nom of Object.keys(valeurs)) {
      const valeur = valeurs[nom] as ValeurCellule;
      const colonne: ColonneV2 | undefined = spec.colonnes.find((c) => c.entete === nom);
      if (colonne === undefined) {
        throw new ErreurEcriture('colonne_inconnue', `La colonne « ${nom} » n'existe pas.`);
      }
      if (colonne.role === 'calculee') {
        throw new ErreurEcriture(
          'colonne_formule',
          `La colonne « ${nom} » est calculée par le classeur : l'app n'y écrit jamais.`,
        );
      }
      if (!typeConforme(colonne.format, valeur)) {
        throw new ErreurEcriture(
          'valeur_invalide',
          `La colonne « ${nom} » attend ${ATTENDU[colonne.format]}.`,
        );
      }
      const lettre = schema.colonnes.find((c) => c.entete === nom)?.lettre;
      if (lettre === undefined) {
        throw new ErreurEcriture('colonne_inconnue', `La colonne « ${nom} » n'existe pas.`);
      }
      ligne.push({ lettre, valeur });
    }
    aEcrire.push(ligne);
  }

  const premiere = premiereLigneLibreV2(xml, schema, spec);
  const premiereOuEpuisee = premiere ?? schema.derniereLigne + 1;
  if (premiere === null || premiere + lignes.length - 1 > schema.derniereLigne) {
    throw new ErreurEcriture(
      'lignes_epuisees',
      `Les lignes préparées du tableau ${spec.nom} sont épuisées : il faut préparer de nouvelles lignes.`,
    );
  }

  // Phase de contrôle complète avant toute modification.
  const remplacements: { debut: number; fin: number; patch: Patch }[] = [];
  const numeros: number[] = [];
  aEcrire.forEach((cellules, i) => {
    const numero = premiereOuEpuisee + i;
    numeros.push(numero);
    for (const { lettre, valeur } of cellules) {
      const ref = `${lettre}${numero}`;
      const trouvee = localiserCellule(xml, ref);
      const forme = new RegExp(`^<c r="${ref}"(?: s="([0-9]+)")?(?:/>|></c>)$`).exec(
        trouvee.element,
      );
      if (forme === null) {
        throw new ErreurEcriture(
          'cellule_non_vide',
          `La cellule ${ref} n'est pas vide : l'écriture est refusée.`,
        );
      }
      remplacements.push({
        debut: trouvee.debut,
        fin: trouvee.fin,
        patch: {
          cellule: ref,
          avant: trouvee.element,
          apres: construireCellule(ref, forme[1], valeur),
        },
      });
    }
  });

  // Application de la fin vers le début : les positions restent valides.
  let resultat = xml;
  for (const r of [...remplacements].sort((a, b) => b.debut - a.debut)) {
    resultat = resultat.slice(0, r.debut) + r.patch.apres + resultat.slice(r.fin);
  }
  return { xml: resultat, lignes: numeros, patchs: remplacements.map((r) => r.patch) };
}

/** Colonnes d'une ligne de lot qui se complètent depuis l'app (liste figée). */
export const COLONNES_COMPLETABLES = [
  'Masse triée (g)',
  'Date de tri',
  'Clôture',
  'Motif de clôture',
  'Fusionné dans',
  'Date de clôture',
  'Clôture annulée',
] as const;

/**
 * Complète des cellules vides existantes d'une ligne de TabStock. Ne crée jamais de cellule :
 * une cellule absente est refusée. Tous les contrôles précèdent la moindre modification.
 */
export function completerCellulesV2(
  xml: string,
  schema: SchemaTableGenerique,
  spec: TableV2,
  ligne: number,
  valeurs: Readonly<Record<string, ValeurCellule>>,
): { xml: string; patchs: Patch[] } {
  verifierAccordV2(schema, spec);
  if (spec.nom !== 'TabStock') {
    throw new ErreurEcriture(
      'colonne_non_completable',
      'Seules les lignes du Stock se complètent.',
    );
  }
  const noms = Object.keys(valeurs);
  if (noms.length === 0) {
    throw new ErreurEcriture('valeur_invalide', 'Aucune valeur à écrire.');
  }
  if (!Number.isInteger(ligne) || ligne < schema.premiereLigne || ligne > schema.derniereLigne) {
    throw new ErreurEcriture('ligne_introuvable', `La ligne ${ligne} est hors du tableau.`);
  }

  const remplacements: { debut: number; fin: number; patch: Patch }[] = [];
  for (const nom of noms) {
    const valeur = valeurs[nom] as ValeurCellule;
    const colonne: ColonneV2 | undefined = spec.colonnes.find((c) => c.entete === nom);
    if (colonne === undefined) {
      throw new ErreurEcriture('colonne_inconnue', `La colonne « ${nom} » n'existe pas.`);
    }
    if (colonne.role === 'calculee') {
      throw new ErreurEcriture(
        'colonne_formule',
        `La colonne « ${nom} » est calculée par le classeur : l'app n'y écrit jamais.`,
      );
    }
    if (!(COLONNES_COMPLETABLES as readonly string[]).includes(nom)) {
      throw new ErreurEcriture(
        'colonne_non_completable',
        `La colonne « ${nom} » ne se complète pas depuis l'app.`,
      );
    }
    if (!typeConforme(colonne.format, valeur)) {
      throw new ErreurEcriture(
        'valeur_invalide',
        `La colonne « ${nom} » attend ${ATTENDU[colonne.format]}.`,
      );
    }
    const lettre = schema.colonnes.find((c) => c.entete === nom)?.lettre;
    if (lettre === undefined) {
      throw new ErreurEcriture('colonne_inconnue', `La colonne « ${nom} » n'existe pas.`);
    }
    const ref = `${lettre}${ligne}`;
    const trouvee = localiserCellule(xml, ref);
    const forme = new RegExp(`^<c r="${ref}"(?: s="([0-9]+)")?(?:/>|></c>)$`).exec(trouvee.element);
    if (forme === null) {
      throw new ErreurEcriture(
        'cellule_non_vide',
        `La cellule ${ref} n'est pas vide : l'écriture est refusée.`,
      );
    }
    remplacements.push({
      debut: trouvee.debut,
      fin: trouvee.fin,
      patch: {
        cellule: ref,
        avant: trouvee.element,
        apres: construireCellule(ref, forme[1], valeur),
      },
    });
  }

  let resultat = xml;
  for (const r of [...remplacements].sort((a, b) => b.debut - a.debut)) {
    resultat = resultat.slice(0, r.debut) + r.patch.apres + resultat.slice(r.fin);
  }
  return { xml: resultat, patchs: remplacements.map((r) => r.patch) };
}
