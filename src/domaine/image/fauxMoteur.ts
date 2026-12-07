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
  opts: { largeur?: number; hauteur?: number; erreur?: CodeErreurPhoto } = {},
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
          return Promise.resolve(
            new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }),
          );
        },
        fermer: () => undefined,
      });
    },
  };
}
