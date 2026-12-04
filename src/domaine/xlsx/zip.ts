// Seul endroit du domaine qui touche à JSZip (avec les bords de l'application).
import JSZip from 'jszip';
import { ErreurLecture } from './erreurs';

export interface ZipClasseur {
  /** Parties décompressées, par chemin. */
  parties: Map<string, Uint8Array>;
  /** Ordre d'origine des entrées du zip, conservé à la régénération. */
  ordre: string[];
}

const DATE_ENTREES = new Date('2026-01-01T00:00:00Z');

export async function ouvrirClasseur(bytes: Uint8Array): Promise<ZipClasseur> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch (e) {
    throw new ErreurLecture(
      'partie_absente',
      `Le fichier n'est pas un classeur Excel valide (${e instanceof Error ? e.message : 'zip illisible'}).`,
    );
  }
  const parties = new Map<string, Uint8Array>();
  const ordre: string[] = [];
  for (const [chemin, entree] of Object.entries(zip.files)) {
    if (entree.dir) continue;
    ordre.push(chemin);
    parties.set(chemin, await entree.async('uint8array'));
  }
  return { parties, ordre };
}

export function lireTexte(zip: ZipClasseur, chemin: string): string {
  const octets = zip.parties.get(chemin);
  if (octets === undefined) {
    throw new ErreurLecture('partie_absente', `Partie absente du classeur : ${chemin}.`);
  }
  return new TextDecoder('utf-8').decode(octets);
}

/**
 * Régénère le zip dans l'ordre d'origine ; `remplacements` substitue des parties
 * (les chaînes sont encodées en UTF-8). Les parties nouvelles sont ajoutées à la fin.
 */
export async function regenererClasseur(
  zip: ZipClasseur,
  remplacements: ReadonlyMap<string, string | Uint8Array>,
): Promise<Uint8Array> {
  const encodeur = new TextEncoder();
  const sortie = new JSZip();
  const noms = [...zip.ordre];
  for (const chemin of remplacements.keys()) {
    if (!zip.parties.has(chemin)) noms.push(chemin);
  }
  for (const chemin of noms) {
    const remplacement = remplacements.get(chemin);
    let contenu: Uint8Array | undefined;
    if (remplacement === undefined) contenu = zip.parties.get(chemin);
    else contenu = typeof remplacement === 'string' ? encodeur.encode(remplacement) : remplacement;
    if (contenu === undefined) continue;
    sortie.file(chemin, contenu, { date: DATE_ENTREES, createFolders: false });
  }
  return sortie.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}
