import { creerClaudeFactice, optionsDepuisUrl } from './creerClaudeFactice';

// Chargé uniquement en développement (import dynamique sous import.meta.env.DEV).
export async function installerFactice(): Promise<Claude> {
  const recherche = (globalThis as { location?: { search?: string } }).location?.search ?? '';
  const factice = creerClaudeFactice(optionsDepuisUrl(recherche));
  (globalThis as { claude?: Claude }).claude = factice;
  console.info('[SIRAS] adaptateur factice actif');
  return factice;
}
