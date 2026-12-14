// Valeurs calées sur la mesure réelle du spike (plan 01-09, claude.ai desktop, contrat runtime 0.2.101).
export const LIMITES_FACTICE = {
  // Non mesurée au spike : valeur du contrat (20 Mio par asset).
  assetMaxOctets: 20 * 1024 * 1024,
  // Mesuré : assets.usage().maxFiles = 5000.
  assetsMaxFiles: 5000,
  // Mesuré : assets.usage().maxBytes = 1073741824.
  assetsMaxBytes: 1024 * 1024 * 1024,
  // Non mesurée au spike : valeur provisoire (le repli db-200k reste disponible).
  dbDocMaxOctets: 256 * 1024,
  // Mesuré : sample.limits().maxPromptBytes = 262144.
  sampleMaxPromptBytes: 262144,
  // Mesuré : sample.limits().images.maxCount = 4.
  imagesMaxCount: 4,
  // Mesuré : sample.limits().images.maxInputBytes = 20000000 (20 Mo décimaux, pas 20 Mio).
  imagesMaxInputBytes: 20000000,
} as const;
