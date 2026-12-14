// FORMAT 1 : lu seulement par les scripts de migration.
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
import type { SchemaTable, ValeurCellule } from '../../modele/types';

import {
  ErreurEcriture,
  annulerPatchs,
  construireCellule,
  echapperTexteXml,
  formaterNombre,
  localiserCellule,
  nettoyerTexte,
  type Patch,
} from '../../xlsx/cellules';

export { ErreurEcriture, annulerPatchs, echapperTexteXml, formaterNombre, nettoyerTexte };
export type { Patch, CodeErreurEcriture } from '../../xlsx/cellules';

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
