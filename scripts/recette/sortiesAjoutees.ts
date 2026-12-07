// Contrôle des lignes ajoutées à TabSorties dans un export (recette réelle de la livraison).
// Fonction pure : aucune valeur de cellule n'est rendue (ni numéro de lot, ni destination, ni poids),
// le résultat est recopiable dans un rapport public. Seul indicateur numérique : le signe du poids.
import {
  COLONNES_FORMULE_SORTIES,
  COLONNES_SAISIE_SORTIES,
} from '../../src/domaine/modele/colonnes';
import { lireSchemas } from '../../src/domaine/xlsx/schema';
import { lireTexte, ouvrirClasseur } from '../../src/domaine/xlsx/zip';

export interface SortieAjoutee {
  ligne: number;
  /** Cellule A de type chaîne (inlineStr, chaîne partagée ou formule texte), jamais un nombre. */
  numeroLotTexte: boolean;
  /** Lettres des colonnes de saisie (A à E) non vides. */
  colonnesSaisieRemplies: string[];
  /** F garde sa formule. */
  formuleFIntacte: boolean;
  /** Le poids fourni (colonne C) est négatif : rectification. */
  poidsNegatif: boolean;
}

interface CelluleBrute {
  lettre: string;
  attributs: string;
  contenu: string;
}

const CELLULE = /<c r="([A-Z]{1,3})([0-9]{1,7})"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;

function aUneValeur(contenu: string): boolean {
  return /<v>[^<]+<\/v>/.test(contenu) || /<t(?: [^>]*)?>[^<]+<\/t>/.test(contenu);
}

export async function analyserSortiesAjoutees(
  octets: Uint8Array,
  depuis: number,
): Promise<SortieAjoutee[]> {
  const zip = await ouvrirClasseur(octets);
  const schema = lireSchemas(zip).sorties;
  const xml = lireTexte(zip, schema.cheminFeuille);
  const saisie = new Set<string>(COLONNES_SAISIE_SORTIES);

  const parLigne = new Map<number, CelluleBrute[]>();
  for (const m of xml.matchAll(CELLULE)) {
    const ligne = Number(m[2]);
    if (ligne < depuis || ligne > schema.derniereLigne) continue;
    const cellule: CelluleBrute = {
      lettre: m[1] ?? '',
      attributs: m[3] ?? '',
      contenu: m[4] ?? '',
    };
    const liste = parLigne.get(ligne);
    if (liste === undefined) parLigne.set(ligne, [cellule]);
    else liste.push(cellule);
  }

  const sortie: SortieAjoutee[] = [];
  for (const ligne of [...parLigne.keys()].sort((a, b) => a - b)) {
    const cellules = parLigne.get(ligne) ?? [];
    const a = cellules.find((c) => c.lettre === 'A');
    if (a === undefined || !aUneValeur(a.contenu)) continue;
    const type = /(?:^|\s)t="([^"]*)"/.exec(a.attributs)?.[1];
    const c = cellules.find((x) => x.lettre === 'C');
    const valeurC = c === undefined ? undefined : /<v>([^<]+)<\/v>/.exec(c.contenu)?.[1];
    sortie.push({
      ligne,
      numeroLotTexte: type === 'inlineStr' || type === 's' || type === 'str',
      colonnesSaisieRemplies: cellules
        .filter((x) => saisie.has(x.lettre) && aUneValeur(x.contenu))
        .map((x) => x.lettre),
      formuleFIntacte: COLONNES_FORMULE_SORTIES.every((l) =>
        cellules.some((x) => x.lettre === l && /<f[ >/]/.test(x.contenu)),
      ),
      poidsNegatif: valeurC !== undefined && Number(valeurC) < 0,
    });
  }
  return sortie;
}
