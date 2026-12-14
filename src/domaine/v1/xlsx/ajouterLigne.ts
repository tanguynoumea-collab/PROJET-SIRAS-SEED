// FORMAT 1 : lu seulement par les scripts de migration.
// Ajout d'une ligne au classeur : écriture chirurgicale, contrôle d'intégrité, relecture (XLSX-02/03/04).
import { ENTETES_SORTIES, ENTETES_STOCK } from '../modele/colonnes';
import type { Classeur, NomTable, ValeurCellule } from '../../modele/types';
import { ErreurEcriture, ecrireLigne, nettoyerTexte, type Patch } from './ecriture';
import { comparerParties } from '../../xlsx/integrite';
import { lireClasseur } from './lecture';
import { lireSchemas } from '../../xlsx/schema';
import { lireTexte, ouvrirClasseur, regenererClasseur } from '../../xlsx/zip';

export interface ResultatAjout {
  bytes: Uint8Array;
  ligne: number;
  patchs: Patch[];
  cheminFeuille: string;
}

/** En-tête de colonne -> champ de la ligne relue. */
const CHAMPS_STOCK: Readonly<Record<string, string>> = {
  [ENTETES_STOCK.numeroLot]: 'numeroLot',
  [ENTETES_STOCK.espece]: 'espece',
  [ENTETES_STOCK.dateReception]: 'dateReception',
  [ENTETES_STOCK.lieuCollecte]: 'lieuCollecte',
  [ENTETES_STOCK.client]: 'client',
  [ENTETES_STOCK.collecteur]: 'collecteur',
  [ENTETES_STOCK.masseBrute]: 'masseBruteG',
  [ENTETES_STOCK.masseTriee]: 'masseTrieeG',
  [ENTETES_STOCK.dateComptage]: 'dateComptage',
  [ENTETES_STOCK.grainesParGramme]: 'grainesParGramme',
  [ENTETES_STOCK.dateGermination]: 'dateGermination',
  [ENTETES_STOCK.tauxGermination]: 'tauxGermination',
  [ENTETES_STOCK.remarques]: 'remarques',
};

const CHAMPS_SORTIES: Readonly<Record<string, string>> = {
  [ENTETES_SORTIES.numeroLot]: 'numeroLot',
  [ENTETES_SORTIES.dateSortie]: 'dateSortie',
  [ENTETES_SORTIES.poidsFourni]: 'poidsFourniG',
  [ENTETES_SORTIES.destination]: 'destination',
  [ENTETES_SORTIES.remarques]: 'remarques',
};

/** Retour à la ligne normalisé : la relecture ne distingue pas \r\n de \n. */
const normaliser = (s: string): string => s.replace(/\r\n?/g, '\n');

function verifierRelecture(
  relu: Classeur,
  table: NomTable,
  ligne: number,
  valeurs: Readonly<Record<string, ValeurCellule>>,
): void {
  const lignes: readonly object[] = table === 'TabStock' ? relu.lots : relu.sorties;
  const trouvee = (lignes as readonly Record<string, unknown>[]).find((l) => l['ligne'] === ligne);
  if (trouvee === undefined) {
    throw new ErreurEcriture(
      'relecture',
      `La ligne ${ligne} écrite est introuvable à la relecture.`,
    );
  }
  const champs = table === 'TabStock' ? CHAMPS_STOCK : CHAMPS_SORTIES;
  for (const [entete, v] of Object.entries(valeurs)) {
    const champ = champs[entete];
    const lu = champ === undefined ? undefined : trouvee[champ];
    let ok = false;
    switch (v.type) {
      case 'texte':
        ok = typeof lu === 'string' && normaliser(lu) === normaliser(nettoyerTexte(v.valeur));
        break;
      case 'nombre':
        ok = typeof lu === 'number' && Math.abs(lu - v.valeur) < 1e-9;
        break;
      case 'date':
        ok = typeof lu === 'number' && lu === v.serie;
        break;
    }
    if (!ok) {
      throw new ErreurEcriture(
        'relecture',
        `La relecture de « ${entete} » (ligne ${ligne}) ne correspond pas à la valeur écrite.`,
      );
    }
  }
}

export async function ajouterLigne(
  bytes: Uint8Array,
  table: NomTable,
  valeurs: Readonly<Record<string, ValeurCellule>>,
  options?: { apresEcriture?: (xml: string) => string },
): Promise<ResultatAjout> {
  const zip = await ouvrirClasseur(bytes);
  const schemas = lireSchemas(zip);
  const schema = table === 'TabStock' ? schemas.stock : schemas.sorties;
  const cheminFeuille = schema.cheminFeuille;

  const ecrit = ecrireLigne(lireTexte(zip, cheminFeuille), schema, valeurs);
  const xml = options?.apresEcriture === undefined ? ecrit.xml : options.apresEcriture(ecrit.xml);

  const nouveau = await regenererClasseur(zip, new Map([[cheminFeuille, xml]]));
  const zipNouveau = await ouvrirClasseur(nouveau);

  // Seule la feuille cible peut différer.
  const diff = comparerParties(zip, zipNouveau);
  const autres = diff.modifiees.filter((c) => c !== cheminFeuille);
  if (autres.length > 0 || diff.ajoutees.length > 0 || diff.manquantes.length > 0) {
    throw new ErreurEcriture(
      'integrite',
      `Contrôle d'intégrité échoué : parties modifiées ${autres.join(', ') || 'aucune'}, ajoutées ${diff.ajoutees.join(', ') || 'aucune'}, manquantes ${diff.manquantes.join(', ') || 'aucune'}.`,
    );
  }

  // Relecture de la ligne écrite (XLSX-04).
  let relu: Classeur;
  try {
    relu = await lireClasseur(nouveau);
  } catch (e) {
    throw new ErreurEcriture(
      'relecture',
      `Le classeur écrit est illisible : ${e instanceof Error ? e.message : 'erreur inconnue'}`,
    );
  }
  verifierRelecture(relu, table, ecrit.ligne, valeurs);

  return { bytes: nouveau, ligne: ecrit.ligne, patchs: ecrit.patchs, cheminFeuille };
}
