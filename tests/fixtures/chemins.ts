import { existsSync } from 'node:fs';

export const CHEMIN_MINI = 'tests/fixtures/mini-classeur.xlsx';
export const CHEMIN_MINI_V2 = 'tests/fixtures/v2/mini-v2.xlsx';
// Export signé par le code du tag v0.2.0 (scripts/fixtures/compat-v020.mjs) : ne jamais le régénérer autrement.
export const CHEMIN_EXPORT_V020 = 'tests/fixtures/v2/export-v0.2.0.xlsx';
// Export fictif signé avec l'empreinte des espèces (scripts/fixtures/figer-export-especes.ts) : figé,
// ne jamais le régénérer.
export const CHEMIN_EXPORT_ESPECES = 'tests/fixtures/v2/export-especes.xlsx';
export const CHEMIN_VRAI_CLASSEUR =
  process.env.SIRAS_CLASSEUR ?? 'donnees/source/Stock_graines_15 oct 2026.xlsx';
export const vraiClasseurPresent = (): boolean => existsSync(CHEMIN_VRAI_CLASSEUR);
