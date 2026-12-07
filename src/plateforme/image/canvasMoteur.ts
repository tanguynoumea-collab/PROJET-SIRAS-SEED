// Moteur d'image réel : createImageBitmap + canvas. Aucun canvas en node : la preuve est la recette (03-09).
import {
  ErreurPhoto,
  type MoteurImage,
  type PhotoDecodee,
  type RectSource,
  type TailleSortie,
} from '../../domaine/image/moteurImage';

const MAX_PIXELS = 64e6;

function versBlob(
  bitmap: ImageBitmap,
  src: RectSource,
  sortie: TailleSortie,
  qualite: number,
): Promise<Blob> {
  const largeur = Math.max(1, Math.round(sortie.largeur));
  const hauteur = Math.max(1, Math.round(sortie.hauteur));
  const dessiner = (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null) => {
    if (!ctx) throw new ErreurPhoto('encodage');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, src.x, src.y, src.largeur, src.hauteur, 0, 0, largeur, hauteur);
  };
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(largeur, hauteur);
    dessiner(canvas.getContext('2d'));
    return canvas
      .convertToBlob({ type: 'image/jpeg', quality: qualite })
      .catch(() => Promise.reject(new ErreurPhoto('encodage')));
  }
  const canvas = document.createElement('canvas');
  canvas.width = largeur;
  canvas.height = hauteur;
  dessiner(canvas.getContext('2d'));
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new ErreurPhoto('encodage'))),
      'image/jpeg',
      qualite,
    );
  });
}

export function creerMoteurCanvas(): MoteurImage {
  return {
    async decoder(fichier: Blob): Promise<PhotoDecodee> {
      let bitmap: ImageBitmap;
      try {
        bitmap = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
      } catch {
        throw new ErreurPhoto('illisible');
      }
      if (bitmap.width * bitmap.height > MAX_PIXELS) {
        bitmap.close();
        throw new ErreurPhoto('trop_grande');
      }
      return {
        largeur: bitmap.width,
        hauteur: bitmap.height,
        rendre: (src, sortie, qualite) => versBlob(bitmap, src, sortie, qualite),
        fermer: () => bitmap.close(),
      };
    },
  };
}
