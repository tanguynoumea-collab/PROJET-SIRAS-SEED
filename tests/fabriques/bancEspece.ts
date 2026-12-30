// Dépôt factice et base fictive partagés par les tests de la fiche espèce. Jamais importé par src/
// hors des tests.
import { creerDepot } from '../../src/base/depot';
import type { AnnexeLue, BaseChargee, Depot } from '../../src/base/types';
import {
  creerClaudeFactice,
  type ClaudeFactice,
  type OperationFactice,
  type PanneFactice,
} from '../../src/plateforme/factice/creerClaudeFactice';
import { baseSyntheseV2 } from '../fixtures/baseSyntheseV2';
import { miniV2Signee } from '../fixtures/baseV2';

/** Le jour de la base fictive (voir AUJOURDHUI_SYNTHESE). */
const MAINTENANT = new Date(2026, 11, 4, 9, 0);

export type ReglePanne = (
  op: OperationFactice,
  n: number,
  chemin?: string,
) => PanneFactice | null;

export interface BancEspece {
  claude: ClaudeFactice;
  depot: Depot;
  base: BaseChargee;
  etat: { regle: ReglePanne | null; temps: number };
  depotAutreOnglet(): Promise<Depot>;
  /** Règle à poser dans `etat.regle` : la première écriture du pointeur échoue. */
  panneUneFois(apresEffet: boolean): ReglePanne;
}

// Signer la base est lent : une seule fois par fichier de test (Vitest isole les modules).
let amorceCommune: Promise<Uint8Array> | null = null;
const amorceSynthese = (): Promise<Uint8Array> =>
  (amorceCommune ??= baseSyntheseV2().then((octets) => miniV2Signee(octets)));

function panneUneFois(apresEffet: boolean): ReglePanne {
  let faite = false;
  return (op, _n, chemin) => {
    if (!faite && op === 'db.set' && chemin === 'base/pointeur') {
      faite = true;
      return { code: 'unavailable', apresEffet };
    }
    return null;
  };
}

export async function creerBancEspece(options: { octets?: Uint8Array } = {}): Promise<BancEspece> {
  const amorce = options.octets ?? (await amorceSynthese());
  const etat: BancEspece['etat'] = { regle: null, temps: MAINTENANT.getTime() };
  const claude = creerClaudeFactice({
    maintenant: () => etat.temps,
    pannes: { sur: (op, n, chemin) => etat.regle?.(op, n, chemin) ?? null },
  });
  const db = (await claude.use('db'))!;
  const assets = (await claude.use('assets'))!;
  const absente = async (): Promise<AnnexeLue> => 'absente';
  const fabriquer = (idOnglet: string): Depot =>
    creerDepot({
      db,
      assets,
      lireAssetTexte: (id) => claude.lireTexte(id),
      lireAnnexe: absente,
      horloge: () => new Date(etat.temps),
      idOnglet,
      attendre: async () => undefined,
    });
  const depot = fabriquer('onglet-A');
  await depot.enregistrer(amorce, { seqCharge: null, origine: 'amorcage' });
  const base = await depot.charger();
  return {
    claude,
    depot,
    base,
    etat,
    depotAutreOnglet: async () => fabriquer('onglet-B'),
    panneUneFois,
  };
}
