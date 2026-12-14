import { existsSync } from 'node:fs';

export const CHEMIN_MINI = 'tests/fixtures/mini-classeur.xlsx';
export const CHEMIN_MINI_V2 = 'tests/fixtures/v2/mini-v2.xlsx';
export const CHEMIN_VRAI_CLASSEUR =
  process.env.SIRAS_CLASSEUR ?? 'donnees/source/Stock_graines_15 oct 2026.xlsx';
export const vraiClasseurPresent = (): boolean => existsSync(CHEMIN_VRAI_CLASSEUR);
