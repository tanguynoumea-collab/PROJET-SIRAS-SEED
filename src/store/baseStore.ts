// État de la base vivante : chargement, prête (index + anomalies), erreur. Jamais de base vide en cas d'échec.
import { create } from 'zustand';
import type { UseBoundStore, StoreApi } from 'zustand';
import { ErreurDepot, MESSAGES_DEPOT } from '../base/erreurs';
import type { CodeErreurDepot } from '../base/erreurs';
import type { BaseChargee, Depot } from '../base/types';
import type { Anomalie } from '../domaine/anomalies/detecterAnomalies';
import { detecterAnomalies } from '../domaine/anomalies/detecterAnomalies';
import { anomaliesParLigne } from '../domaine/fiche/construireFiche';
import { indexerLots } from '../domaine/recherche/indexer';
import type { IndexLots } from '../domaine/recherche/indexer';
import type { Plateforme } from '../plateforme/types';

type Db = NonNullable<Plateforme['db']>;

const CHEMIN_PREFERENCES = 'app/preferences';

export type EtatBase =
  | { statut: 'chargement' }
  | {
      statut: 'pret';
      base: BaseChargee;
      index: IndexLots;
      anomalies: ReadonlyMap<number, Anomalie[]>;
      bienvenue: boolean;
    }
  | { statut: 'erreur'; code: CodeErreurDepot; message: string };

export const MESSAGE_ECRITURE_EN_COURS =
  'Un autre enregistrement est en cours dans cet onglet : réessayez dans un instant.';

export type DetenteurEcriture = 'reception' | 'sortie';

interface BaseEtat {
  etat: EtatBase;
  depot: Depot | null;
  db: Db | null;
  ecritureEnCours: DetenteurEcriture | null;
  /** Une seule écriture du classeur à la fois dans l'onglet (réception et sorties). Rend false si déjà prise. */
  prendreEcriture(qui: DetenteurEcriture): boolean;
  /** Libère seulement si `qui` détient le verrou. */
  libererEcriture(qui: DetenteurEcriture): void;
  demarrer(depot: Depot, db: Db | null): Promise<void>;
  remplacer(base: BaseChargee): void;
  masquerBienvenue(): Promise<void>;
  reessayer(): Promise<void>;
}

function calculer(base: BaseChargee): {
  base: BaseChargee;
  index: IndexLots;
  anomalies: ReadonlyMap<number, Anomalie[]>;
} {
  return {
    base,
    index: indexerLots(base.classeur),
    anomalies: anomaliesParLigne(detecterAnomalies(base.classeur)),
  };
}

async function bienvenueAAfficher(db: Db | null): Promise<boolean> {
  if (db === null) return false;
  try {
    const snap = await db.doc(CHEMIN_PREFERENCES).get();
    if (!snap.exists) return true;
    const donnees = snap.data() as { bienvenueVue?: unknown } | undefined;
    return donnees?.bienvenueVue !== true;
  } catch {
    return false; // on ne dérange pas si on ne sait pas
  }
}

export const baseStore: UseBoundStore<StoreApi<BaseEtat>> = create<BaseEtat>((set, get) => ({
  etat: { statut: 'chargement' },
  depot: null,
  db: null,
  ecritureEnCours: null,
  prendreEcriture(qui) {
    if (get().ecritureEnCours !== null) return false;
    set({ ecritureEnCours: qui });
    return true;
  },
  libererEcriture(qui) {
    if (get().ecritureEnCours === qui) set({ ecritureEnCours: null });
  },
  async demarrer(depot, db) {
    set({ etat: { statut: 'chargement' }, depot, db });
    try {
      const { base } = await depot.demarrer();
      const bienvenue = await bienvenueAAfficher(db);
      set({ etat: { statut: 'pret', ...calculer(base), bienvenue } });
    } catch (e) {
      const code: CodeErreurDepot = e instanceof ErreurDepot ? e.code : 'injoignable';
      const message = e instanceof ErreurDepot ? e.message : MESSAGES_DEPOT.injoignable;
      set({ etat: { statut: 'erreur', code, message } });
    }
  },
  remplacer(base) {
    set({ etat: { statut: 'pret', ...calculer(base), bienvenue: false } });
  },
  async masquerBienvenue() {
    const { etat, db } = get();
    if (etat.statut === 'pret') set({ etat: { ...etat, bienvenue: false } });
    if (db === null) return;
    try {
      await db.doc(CHEMIN_PREFERENCES).set({ bienvenueVue: true });
    } catch {
      // lecture seule ou réseau : le message disparaît quand même pour cette visite
    }
  },
  async reessayer() {
    const { depot, db } = get();
    if (depot) await get().demarrer(depot, db);
  },
}));

export const useEtatBase = (): EtatBase => baseStore((s) => s.etat);
