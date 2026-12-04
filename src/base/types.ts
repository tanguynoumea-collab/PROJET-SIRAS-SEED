// Contrats du dépôt de la base : pointeur unique (seule vérité), versions, dépendances injectées.
import { z } from 'zod';
import type { Classeur } from '../domaine/modele/types';
import type { Plateforme } from '../plateforme/types';

export type Origine = 'amorcage' | 'ecriture' | 'restauration';

export interface VersionBase {
  assetId: string;
  sha256: string;
  octets: number;
  seq: number;
  enregistreLe: string;
  origine: Origine;
}

export interface Pointeur {
  schema: 1;
  courant: VersionBase;
  precedentes: VersionBase[];
}

const schemaVersion: z.ZodType<VersionBase> = z.object({
  assetId: z.string().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  octets: z.number().int().positive(),
  seq: z.number().int().positive(),
  enregistreLe: z.string().min(1),
  origine: z.enum(['amorcage', 'ecriture', 'restauration']),
});

export const schemaPointeur: z.ZodType<Pointeur> = z.object({
  schema: z.literal(1),
  courant: schemaVersion,
  precedentes: z.array(schemaVersion).max(2),
});

export interface BaseChargee {
  octets: Uint8Array;
  classeur: Classeur;
  seq: number;
  version: VersionBase;
  precedentes: VersionBase[];
  repli: boolean;
}

export type AnnexeLue = { nom: string; octets: Uint8Array } | 'absente';

export interface DependancesDepot {
  db: NonNullable<Plateforme['db']> | null;
  assets: NonNullable<Plateforme['assets']> | null;
  lireAssetTexte: ((id: string) => Promise<string>) | null;
  lireAnnexe: () => Promise<AnnexeLue>;
  horloge: () => Date;
  idOnglet: string;
  attendre?: (ms: number) => Promise<void>;
}

export interface Depot {
  demarrer(): Promise<{ base: BaseChargee; amorcee: boolean }>;
  charger(): Promise<BaseChargee>;
  enregistrer(
    octets: Uint8Array,
    opts: { seqCharge: number | null; origine: Origine },
  ): Promise<VersionBase>;
  restaurer(octets: Uint8Array): Promise<BaseChargee>;
}
