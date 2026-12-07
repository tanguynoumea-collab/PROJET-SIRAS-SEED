// Préparation des photos : archive compressée (D-07) et images de lecture découpées (D-12).
// Pur : le moteur d'image est injecté (canvas réel dans la plateforme, faux moteur en test).
import {
  COTE_ARCHIVE_PX,
  OCTETS_ARCHIVE_MAX,
  QUALITE_ARCHIVE,
  QUALITES_REPLI_ARCHIVE,
  QUALITE_BANDEAU,
  type NomBandeau,
} from '../fiche-papier/gabarit';
import { MODE_LECTURE_DEFAUT, planDecoupe, type ModeLecture } from '../fiche-papier/planDecoupe';
import { calculerEchelle } from './echelle';
import { detecterFormat } from './formats';
import { ErreurPhoto, type MoteurImage } from './moteurImage';

export interface Archive {
  blob: Blob;
  largeur: number;
  hauteur: number;
  octets: number;
}

/** Décode avec l'orientation EXIF, réduit à 2 000 px de côté long au plus, réencode en JPEG. */
export async function preparerArchive(moteur: MoteurImage, fichier: Blob): Promise<Archive> {
  const entete = new Uint8Array(await fichier.slice(0, 16).arrayBuffer());
  const format = detecterFormat(entete);
  if (format === 'heic') throw new ErreurPhoto('heic');
  if (format === 'inconnu') throw new ErreurPhoto('format_inconnu');
  const photo = await moteur.decoder(fichier);
  try {
    const echelle = calculerEchelle(photo.largeur, photo.hauteur, COTE_ARCHIVE_PX);
    const largeur = Math.max(1, Math.round(photo.largeur * echelle));
    const hauteur = Math.max(1, Math.round(photo.hauteur * echelle));
    const source = { x: 0, y: 0, largeur: photo.largeur, hauteur: photo.hauteur };
    // Boucle bornée : qualité seule abaissée, jamais le côté (2 000 px, au-dessus du plancher de 1 600 px).
    let blob = await photo.rendre(source, { largeur, hauteur }, QUALITE_ARCHIVE);
    for (const qualite of QUALITES_REPLI_ARCHIVE) {
      if (blob.size <= OCTETS_ARCHIVE_MAX) break;
      blob = await photo.rendre(source, { largeur, hauteur }, qualite);
    }
    return { blob, largeur, hauteur, octets: blob.size };
  } finally {
    photo.fermer();
  }
}

/** Repart de l'archive : la photo d'origine n'existe plus une fois l'app fermée. */
export async function preparerImagesLecture(
  moteur: MoteurImage,
  archive: Blob,
  maxCount: number | null,
  mode?: ModeLecture,
): Promise<{ images: Blob[]; noms: NomBandeau[] }> {
  const photo = await moteur.decoder(archive);
  try {
    const plan = planDecoupe(photo.largeur, photo.hauteur, maxCount, mode ?? MODE_LECTURE_DEFAUT);
    if (plan.length === 0) {
      throw new Error('Aucune image ne peut être envoyée à Claude : lecture impossible.');
    }
    const images: Blob[] = [];
    for (const d of plan) {
      images.push(await photo.rendre(d.source, d.sortie, QUALITE_BANDEAU));
    }
    return { images, noms: plan.map((d) => d.nom) };
  } finally {
    photo.fermer();
  }
}
