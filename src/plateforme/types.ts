// Types de la couche plateforme : chaque capacité claude.ai a un statut explicite (D-19).
// Une capacité qui n'est pas « disponible » n'expose jamais son objet (champ à null).

export type NomCapacite = 'sample' | 'assets' | 'db' | 'downloads';
export const NOMS_CAPACITES: readonly NomCapacite[] = ['sample', 'assets', 'db', 'downloads'];

export type StatutCapacite = 'disponible' | 'absente' | 'refusee' | 'indisponible';

export interface EtatCapacite {
  nom: NomCapacite;
  statut: StatutCapacite;
  detail?: string;
}

export type ModePlateforme = 'reel' | 'factice' | 'hors-claude';

export interface Plateforme {
  mode: ModePlateforme;
  capacites: Readonly<Record<NomCapacite, EtatCapacite>>;
  sample: ClaudeCapabilityMap['sample'] | null;
  assets: ClaudeCapabilityMap['assets'] | null;
  db: ClaudeCapabilityMap['db'] | null;
  downloads: ClaudeCapabilityMap['downloads'] | null;
  lireAssetTexte: ((id: string) => Promise<string>) | null;
  lireAssetBlob: ((id: string) => Promise<Blob>) | null;
  limitesSample: {
    maxPromptBytes: number;
    imagesMax: number | null;
    modelTiers: readonly string[] | null;
  } | null;
}
