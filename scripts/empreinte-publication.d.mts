export interface EmpreinteBuild {
  algorithme: 'sha256';
  valeur: string;
  fichiers: number;
}
export interface EntreeBuild {
  chemin: string;
  contenu: Uint8Array;
}
export const ENTREES_BUILD: Readonly<{
  fichiers: readonly string[];
  dossiers: readonly string[];
}>;
export const MESSAGE_PUBLICATION_A_JOUR: string;
export const MESSAGE_SANS_EMPREINTE: string;
export const MESSAGE_PUBLICATION_PERIMEE: string;
export function sansRetourChariot(octets: Uint8Array): Uint8Array;
export function calculerEmpreinte(fichiers: ReadonlyArray<EntreeBuild>): EmpreinteBuild;
export function lireEntreesBuild(racine: string): EntreeBuild[];
export function verdictPublication(
  manifeste: unknown,
  calculee: EmpreinteBuild,
): { ok: boolean; message: string };
