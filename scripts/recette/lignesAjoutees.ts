// Contrôle des lignes ajoutées à TabStock dans un export (recette réelle de la réception).
// Fonction pure : aucune valeur de cellule n'est rendue (ni numéro, ni espèce), le résultat est recopiable dans un rapport public.
import { COLONNES_FORMULE_STOCK, COLONNES_SAISIE_STOCK } from '../../src/domaine/modele/colonnes';
import { lireSchemas } from '../../src/domaine/xlsx/schema';
import { lireTexte, ouvrirClasseur } from '../../src/domaine/xlsx/zip';

export interface LigneAjoutee {
  ligne: number;
  /** Cellule B de type chaîne (inlineStr, chaîne partagée ou formule texte), jamais un nombre. */
  numeroLotTexte: boolean;
  /** Lettres des colonnes de saisie non vides. */
  colonnesSaisieRemplies: string[];
  /** A, C, K, Q et R gardent leur formule. */
  colonnesFormuleIntactes: boolean;
}

interface CelluleBrute {
  lettre: string;
  ligne: number;
  attributs: string;
  contenu: string;
}

const CELLULE = /<c r="([A-Z]{1,3})([0-9]{1,7})"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;

function aUneValeur(contenu: string): boolean {
  return /<v>[^<]+<\/v>/.test(contenu) || /<t(?: [^>]*)?>[^<]+<\/t>/.test(contenu);
}

export async function analyserLignesAjoutees(
  octets: Uint8Array,
  depuis: number,
): Promise<LigneAjoutee[]> {
  const zip = await ouvrirClasseur(octets);
  const schema = lireSchemas(zip).stock;
  const xml = lireTexte(zip, schema.cheminFeuille);
  const saisie = new Set<string>(COLONNES_SAISIE_STOCK);
  const formule = COLONNES_FORMULE_STOCK;

  const parLigne = new Map<number, CelluleBrute[]>();
  for (const m of xml.matchAll(CELLULE)) {
    const ligne = Number(m[2]);
    if (ligne < depuis || ligne > schema.derniereLigne) continue;
    const cellule: CelluleBrute = {
      lettre: m[1] ?? '',
      ligne,
      attributs: m[3] ?? '',
      contenu: m[4] ?? '',
    };
    const liste = parLigne.get(ligne);
    if (liste === undefined) parLigne.set(ligne, [cellule]);
    else liste.push(cellule);
  }

  const sortie: LigneAjoutee[] = [];
  for (const ligne of [...parLigne.keys()].sort((a, b) => a - b)) {
    const cellules = parLigne.get(ligne) ?? [];
    const b = cellules.find((c) => c.lettre === 'B');
    if (b === undefined || !aUneValeur(b.contenu)) continue;
    const type = /(?:^|\s)t="([^"]*)"/.exec(b.attributs)?.[1];
    sortie.push({
      ligne,
      numeroLotTexte: type === 'inlineStr' || type === 's' || type === 'str',
      colonnesSaisieRemplies: cellules
        .filter((c) => saisie.has(c.lettre) && aUneValeur(c.contenu))
        .map((c) => c.lettre),
      colonnesFormuleIntactes: formule.every((l) =>
        cellules.some((c) => c.lettre === l && /<f[ >/]/.test(c.contenu)),
      ),
    });
  }
  return sortie;
}
