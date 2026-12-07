// Interface du moteur d'image. Aucun DOM ici : l'implémentation canvas vit dans la plateforme (03-04).

export type CodeErreurPhoto = 'heic' | 'illisible' | 'trop_grande' | 'format_inconnu' | 'encodage';

const MESSAGES: Readonly<Record<CodeErreurPhoto, string>> = {
  heic: 'Cette photo est au format HEIC, que cet appareil ne sait pas lire. Reprenez la photo depuis l’application.',
  illisible: 'Cette photo ne peut pas être ouverte.',
  trop_grande: 'Photo trop grande (plus de 64 millions de pixels).',
  format_inconnu: 'Ce fichier n’est pas une photo JPEG, PNG ou WebP.',
  encodage: 'La photo n’a pas pu être compressée.',
};

export class ErreurPhoto extends Error {
  readonly code: CodeErreurPhoto;
  constructor(code: CodeErreurPhoto) {
    super(MESSAGES[code]);
    this.name = 'ErreurPhoto';
    this.code = code;
  }
}

export interface RectSource {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

export interface TailleSortie {
  largeur: number;
  hauteur: number;
}

export interface PhotoDecodee {
  largeur: number;
  hauteur: number;
  /** Découpe le rectangle source (px) et le rend en JPEG à la taille donnée. */
  rendre(src: RectSource, sortie: TailleSortie, qualite: number): Promise<Blob>;
  fermer(): void;
}

export interface MoteurImage {
  /** Rejette ErreurPhoto('heic' | 'illisible' | 'trop_grande' | 'format_inconnu'). */
  decoder(fichier: Blob): Promise<PhotoDecodee>;
}
