// Valeurs provisoires ; calées sur la mesure S1/S3 au plan 01-09.
export const LIMITES_FACTICE = {
  assetMaxOctets: 20 * 1024 * 1024,
  assetsMaxFiles: 1000,
  assetsMaxBytes: 1024 * 1024 * 1024,
  dbDocMaxOctets: 256 * 1024,
  sampleMaxPromptBytes: 256 * 1024,
  imagesMaxCount: 4,
  imagesMaxInputBytes: 20 * 1024 * 1024,
} as const;

// Date de la mesure réelle qui a calé ces valeurs ; null tant qu'elle n'a pas eu lieu.
export const MESURE_LE: string | null = null;
