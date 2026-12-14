// Contrats du dépôt de la base : pointeur unique (seule vérité), versions, dépendances injectées.
import { z } from 'zod';
import type { Classeur } from '../domaine/modele/types';
import type { ClasseurV2 } from '../domaine/modele/typesV2';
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
  /** Transition phase 6 : rempli par le dépôt bilingue (06-05) ; null pour une base au format 1 ; obligatoire en 06-14. */
  classeurV2?: ClasseurV2 | null;
  /** seq de la version réellement chargée (= version.seq). En repli, inférieur à seqPointeur. */
  seq: number;
  /** seq du courant du pointeur lu au chargement : sert aux restaurations et retours de version. */
  seqPointeur: number;
  version: VersionBase;
  precedentes: VersionBase[];
  repli: boolean;
  /** Vrai si le pointeur a été lu hors cache et sans écriture en attente (fromCache et hasPendingWrites faux). Seul demarrer peut rendre false (D-01). */
  confirmee: boolean;
}

export interface VersionLue {
  version: VersionBase;
  octets: Uint8Array;
  classeur: Classeur;
  /** Transition phase 6 : rempli par le dépôt bilingue (06-05) ; null pour une base au format 1 ; obligatoire en 06-14. */
  classeurV2?: ClasseurV2 | null;
}

/** base = null : écriture faite, relecture ratée ou tombée en repli (D-03) : à relire plus tard. */
export interface IssueRestauration {
  version: VersionBase;
  base: BaseChargee | null;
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
  restaurer(octets: Uint8Array, opts: { seqAttendu: number | null }): Promise<IssueRestauration>;
  lireVersion(version: VersionBase): Promise<VersionLue>;
  revenirA(version: VersionBase, opts: { seqAttendu: number }): Promise<IssueRestauration>;
  lireSeqCourant(): Promise<number | null>;
}
