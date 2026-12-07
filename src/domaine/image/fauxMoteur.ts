// Faux moteur d'image déterministe, pour les tests uniquement (jamais importé par l'app).
import {
  ErreurPhoto,
  type CodeErreurPhoto,
  type MoteurImage,
  type PhotoDecodee,
  type RectSource,
  type TailleSortie,
} from './moteurImage';

export interface AppelRendu {
  src: RectSource;
  sortie: TailleSortie;
  qualite: number;
}

export function creerFauxMoteur(
  opts: {
    largeur?: number;
    hauteur?: number;
    erreur?: CodeErreurPhoto;
    /** Taille du blob rendu à chaque appel (la dernière se répète) ; 4 octets par défaut. */
    octets?: readonly number[];
  } = {},
): MoteurImage & { appels: readonly AppelRendu[] } {
  const appels: AppelRendu[] = [];
  const largeur = opts.largeur ?? 1414;
  const hauteur = opts.hauteur ?? 2000;
  return {
    appels,
    decoder: (): Promise<PhotoDecodee> => {
      if (opts.erreur) return Promise.reject(new ErreurPhoto(opts.erreur));
      return Promise.resolve({
        largeur,
        hauteur,
        rendre: (src: RectSource, sortie: TailleSortie, qualite: number) => {
          appels.push({ src, sortie, qualite });
          const tailles = opts.octets ?? [];
          const n = tailles.length > 0 ? tailles[Math.min(appels.length, tailles.length) - 1]! : 4;
          const octets = new Uint8Array(Math.max(4, n));
          octets.set([0xff, 0xd8], 0);
          octets.set([0xff, 0xd9], octets.length - 2);
          return Promise.resolve(new Blob([octets], { type: 'image/jpeg' }));
        },
        fermer: () => undefined,
      });
    },
  };
}
