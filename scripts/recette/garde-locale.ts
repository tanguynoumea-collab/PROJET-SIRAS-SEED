// Garde d'anonymat locale (04.4, DS-07-N1) : le fichier d'empreintes vit hors du dépôt public.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const CHEMIN_GARDE_RELATIF = 'donnees/garde/empreintes-listes.json';
/** Ancien emplacement suivi : lu une seule fois par le générateur pour reprendre les exceptions. */
export const ANCIEN_CHEMIN_RELATIF = 'tests/empreintes-listes.json';
/** Variable d'environnement : chemin injectable (simule l'absence en test). */
export const VARIABLE_GARDE = 'SIRAS_GARDE_EMPREINTES';
export const MESSAGE_GARDE_ABSENTE =
  'garde locale absente : contrôle sauté sur ce poste (régénérer avec npx tsx scripts/recette/generer-empreintes.ts "<classeur>")';

export function cheminGarde(
  racine: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const valeur = env[VARIABLE_GARDE]?.trim();
  if (valeur) return resolve(racine, valeur);
  return join(racine, ...CHEMIN_GARDE_RELATIF.split('/'));
}

export function gardePresente(chemin: string): boolean {
  return existsSync(chemin);
}
