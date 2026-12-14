// État de la base vivante : chargement, prête (base + vue v2), erreur. Jamais de base vide en cas d'échec.
import { create } from 'zustand';
import type { UseBoundStore, StoreApi } from 'zustand';
import { ErreurDepot, MESSAGES_DEPOT } from '../base/erreurs';
import type { CodeErreurDepot } from '../base/erreurs';
import type { BaseChargee, Depot, IssueRestauration, VersionBase } from '../base/types';
import { calculerVue } from '../domaine/stock/vueLots';
import type { VueBase } from '../domaine/stock/vueLots';
import type { Plateforme } from '../plateforme/types';

type Db = NonNullable<Plateforme['db']>;

const CHEMIN_PREFERENCES = 'app/preferences';

export type EtatBase =
  | { statut: 'chargement' }
  | {
      statut: 'pret';
      base: BaseChargee;
      vue: VueBase;
      bandeauFormat2: boolean;
    }
  | { statut: 'erreur'; code: CodeErreurDepot; message: string };

export const MESSAGE_ECRITURE_EN_COURS =
  'Un autre enregistrement est en cours dans cet onglet : réessayez dans un instant.';

export type DetenteurEcriture = 'reception' | 'sortie' | 'restauration' | 'geste';

/** 'perimee' : la base relue est plus ancienne que celle affichée (relecture lente pendant une écriture) ; rien n'est remplacé. */
export type ResultatRelecture = 'ok' | 'repli' | 'echec' | 'perimee';
export type ResultatRestauration =
  | { ok: true; version: VersionBase; base: BaseChargee | null }
  | { ok: false; message: string; code?: CodeErreurDepot };

interface BaseEtat {
  etat: EtatBase;
  depot: Depot | null;
  db: Db | null;
  ecritureEnCours: DetenteurEcriture | null;
  /** Une écriture a réussi mais la relecture a raté : la prochaine écriture relit d'abord (D-03). */
  baseARelire: boolean;
  /** Nombre de relectures réussies (base à jour, hors repli) ; écouté par les Sorties (04.5 D-10). */
  relectures: number;
  /**
   * Nombre de remplacements de version sans enregistrement (retour, repli accepté, restauration) ;
   * écouté par la réception (04.5 D-02).
   */
  versionsRemplacees: number;
  /** Une seule écriture du classeur à la fois dans l'onglet (réception et sorties). Rend false si déjà prise. */
  prendreEcriture(qui: DetenteurEcriture): boolean;
  /** Libère seulement si `qui` détient le verrou. */
  libererEcriture(qui: DetenteurEcriture): void;
  demarrer(depot: Depot, db: Db | null): Promise<void>;
  remplacer(base: BaseChargee): boolean;
  marquerARelire(): void;
  relire(): Promise<ResultatRelecture>;
  assurerBaseAJour(): Promise<ResultatRelecture>;
  /** Repartir de la version de secours affichée (D-02). */
  accepterRepli(): Promise<ResultatRestauration>;
  revenirAVersion(version: VersionBase): Promise<ResultatRestauration>;
  restaurerExport(octets: Uint8Array, seqAttendu: number | null): Promise<ResultatRestauration>;
  masquerBandeauFormat2(): Promise<void>;
  reessayer(): Promise<void>;
}

function calculer(base: BaseChargee): { base: BaseChargee; vue: VueBase } {
  return { base, vue: calculerVue(base.classeurV2) };
}

async function lirePreferences(db: Db | null): Promise<{ formatV2Vu: boolean }> {
  if (db === null) return { formatV2Vu: true };
  try {
    const snap = await db.doc(CHEMIN_PREFERENCES).get();
    if (!snap.exists) return { formatV2Vu: false };
    const d = snap.data() as { formatV2Vu?: unknown } | undefined;
    return { formatV2Vu: d?.formatV2Vu === true };
  } catch {
    return { formatV2Vu: true }; // on ne dérange pas si on ne sait pas
  }
}

const RAISON_NON_OUVERTE = "Votre base n'est pas encore ouverte.";

export const baseStore: UseBoundStore<StoreApi<BaseEtat>> = create<BaseEtat>((set, get) => ({
  etat: { statut: 'chargement' },
  depot: null,
  db: null,
  ecritureEnCours: null,
  baseARelire: false,
  // Compteurs jamais remis à zéro, pas même par demarrer (04.5).
  relectures: 0,
  versionsRemplacees: 0,
  prendreEcriture(qui) {
    if (get().ecritureEnCours !== null) return false;
    set({ ecritureEnCours: qui });
    return true;
  },
  libererEcriture(qui) {
    if (get().ecritureEnCours === qui) set({ ecritureEnCours: null });
  },
  async demarrer(depot, db) {
    set({ etat: { statut: 'chargement' }, depot, db, baseARelire: false });
    try {
      const { base } = await depot.demarrer();
      const prefs = await lirePreferences(db);
      const bandeauFormat2 = !prefs.formatV2Vu;
      const calcule = calculer(base);
      // Base lue depuis le cache (non confirmée) : relue avant la première écriture (D-05, 04.2).
      set({
        etat: { statut: 'pret', ...calcule, bandeauFormat2 },
        baseARelire: !base.confirmee,
      });
    } catch (e) {
      const code: CodeErreurDepot = e instanceof ErreurDepot ? e.code : 'injoignable';
      const message = e instanceof ErreurDepot ? e.message : MESSAGES_DEPOT.injoignable;
      set({ etat: { statut: 'erreur', code, message } });
    }
  },
  remplacer(base) {
    const avant = get().etat;
    // 07.1 D-05 : une base plus ancienne que celle affichée n'est jamais remise en mémoire.
    if (avant.statut === 'pret' && !avant.base.repli && !base.repli && base.seq < avant.base.seq) {
      return false;
    }
    const bandeauFormat2 = avant.statut === 'pret' ? avant.bandeauFormat2 : false;
    try {
      set({
        etat: { statut: 'pret', ...calculer(base), bandeauFormat2 },
        baseARelire: false,
      });
    } catch (e) {
      const code: CodeErreurDepot = e instanceof ErreurDepot ? e.code : 'injoignable';
      const message = e instanceof ErreurDepot ? e.message : MESSAGES_DEPOT.injoignable;
      set({ etat: { statut: 'erreur', code, message } });
    }
    return true;
  },
  marquerARelire() {
    set({ baseARelire: true });
  },
  async relire() {
    const { depot } = get();
    if (depot === null) return 'echec';
    try {
      const b = await depot.charger();
      const remplace = get().remplacer(b);
      if (!remplace) return 'perimee';
      if (!b.repli) set({ relectures: get().relectures + 1 });
      return b.repli ? 'repli' : 'ok';
    } catch {
      return 'echec';
    }
  },
  async assurerBaseAJour() {
    if (!get().baseARelire) return 'ok';
    const r = await get().relire();
    return r === 'perimee' ? 'echec' : r;
  },
  // Restaurer, revenir à une version et accepter le repli passent tous ici : verrou d'onglet
  // « restauration », seq lu comparé par le dépôt (D-07).
  async accepterRepli() {
    const etat = get().etat;
    if (etat.statut !== 'pret' || !etat.base.repli) {
      return { ok: false, message: "Votre base n'est pas en version de secours." };
    }
    const base = etat.base;
    return sousVerrouRestauration((d) =>
      d.revenirA(base.version, { seqAttendu: base.seqPointeur }),
    );
  },
  async revenirAVersion(version) {
    const etat = get().etat;
    if (etat.statut !== 'pret') return { ok: false, message: RAISON_NON_OUVERTE };
    const base = etat.base;
    return sousVerrouRestauration((d) => d.revenirA(version, { seqAttendu: base.seqPointeur }));
  },
  async restaurerExport(octets, seqAttendu) {
    return sousVerrouRestauration((d) => d.restaurer(octets, { seqAttendu }));
  },
  async masquerBandeauFormat2() {
    const { etat, db } = get();
    if (etat.statut === 'pret') set({ etat: { ...etat, bandeauFormat2: false } });
    if (db === null) return;
    try {
      await db.doc(CHEMIN_PREFERENCES).set({ bienvenueVue: true, formatV2Vu: true });
    } catch {
      // lecture seule ou réseau : le bandeau disparaît quand même pour cette visite
    }
  },
  async reessayer() {
    const { depot, db } = get();
    if (!depot) return;
    await get().demarrer(depot, db);
    // 04.5 D-10 : un « Réessayer » qui rouvre une base à jour est une relecture réussie.
    const etat = get().etat;
    if (etat.statut === 'pret' && etat.base.confirmee && !etat.base.repli) {
      set({ relectures: get().relectures + 1 });
    }
  },
}));

async function sousVerrouRestauration(
  travail: (depot: Depot) => Promise<IssueRestauration>,
): Promise<ResultatRestauration> {
  const { depot } = baseStore.getState();
  if (depot === null) return { ok: false, message: MESSAGES_DEPOT.base_introuvable };
  if (!baseStore.getState().prendreEcriture('restauration')) {
    return { ok: false, message: MESSAGE_ECRITURE_EN_COURS };
  }
  try {
    const issue = await travail(depot);
    if (issue.base !== null) baseStore.getState().remplacer(issue.base);
    else baseStore.getState().marquerARelire();
    // 04.5 D-02 et D-10 : compteurs posés avant la libération du verrou (finally), pour qu'un
    // abonné qui attend ecritureEnCours === null les voie à jour.
    const { relectures, versionsRemplacees } = baseStore.getState();
    baseStore.setState({
      versionsRemplacees: versionsRemplacees + 1,
      relectures: issue.base !== null && !issue.base.repli ? relectures + 1 : relectures,
    });
    return { ok: true, ...issue };
  } catch (e) {
    const code = e instanceof ErreurDepot ? e.code : undefined;
    // Issue inconnue : la base affichée n'est plus sûre, elle sera relue (D-05, 04.2).
    if (code === 'issue_inconnue') baseStore.getState().marquerARelire();
    return {
      ok: false,
      message: e instanceof ErreurDepot ? e.message : MESSAGES_DEPOT.injoignable,
      ...(code !== undefined ? { code } : {}),
    };
  } finally {
    baseStore.getState().libererEcriture('restauration');
  }
}

export const useEtatBase = (): EtatBase => baseStore((s) => s.etat);
