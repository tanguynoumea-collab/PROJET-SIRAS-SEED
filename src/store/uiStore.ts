import { create } from 'zustand';
import type { TypeMouvement } from '../domaine/stock/valeursV2';

export type Ecran =
  'reception' | 'sorties' | 'stock' | 'export' | 'reglages' | 'diagnostic' | 'aide';

const ECRANS: readonly Ecran[] = [
  'reception',
  'sorties',
  'stock',
  'export',
  'reglages',
  'diagnostic',
  'aide',
];

export interface AdresseUi {
  ecran: Ecran;
  ligneLot: number | null;
  /** '#reception/f<id>' : fiche de réception ouverte. */
  ficheOuverte: string | null;
}

/** '#stock/l2802' -> stock, ligne 2802 ; '#reception/f<id>' -> fiche ouverte ; inconnu -> réception. */
export function analyserHash(hash: string): AdresseUi {
  const h = hash.replace(/^#/, '');
  const m = /^stock\/l([0-9]+)$/.exec(h);
  if (m) return { ecran: 'stock', ligneLot: Number(m[1]), ficheOuverte: null };
  const s = /^sorties\/l([0-9]+)$/.exec(h);
  if (s) return { ecran: 'sorties', ligneLot: Number(s[1]), ficheOuverte: null };
  const f = /^reception\/f([A-Za-z0-9_-]+)$/.exec(h);
  if (f?.[1] !== undefined) return { ecran: 'reception', ligneLot: null, ficheOuverte: f[1] };
  return { ecran: ECRANS.find((e) => e === h) ?? 'reception', ligneLot: null, ficheOuverte: null };
}

const adresseCourante = (): AdresseUi =>
  analyserHash(typeof location === 'undefined' ? '' : location.hash);

interface UiEtat {
  ecran: Ecran;
  ligneLot: number | null;
  ficheOuverte: string | null;
  /** Filtre de statut du Stock ; survit à la navigation, effacé par filtrerStock(null). */
  filtreStatut: string | null;
  /** Type de mouvement demandé à l'ouverture de l'écran Sorties. */
  typeMouvementDemande: TypeMouvement | null;
  /** Sortie de brut demandée depuis la fiche (lot À trier seulement). */
  brutDemande: boolean;
  filtrerStock: (statut: string | null) => void;
  aller: (ecran: Ecran) => void;
  ouvrirLot: (ligne: number) => void;
  ouvrirSortie: (ligne: number, type?: TypeMouvement, brut?: boolean) => void;
  fermerLot: () => void;
  ouvrirFiche: (id: string) => void;
  fermerFiche: () => void;
}

export const useUiStore = create<UiEtat>((set) => ({
  ...adresseCourante(),
  filtreStatut: null,
  typeMouvementDemande: null,
  brutDemande: false,
  filtrerStock: (statut) => {
    if (typeof location !== 'undefined') location.hash = 'stock';
    set({
      ecran: 'stock',
      ligneLot: null,
      ficheOuverte: null,
      filtreStatut: statut,
      brutDemande: false,
    });
  },
  aller: (ecran) => {
    if (typeof location !== 'undefined') location.hash = ecran;
    set({
      ecran,
      ligneLot: null,
      ficheOuverte: null,
      typeMouvementDemande: null,
      brutDemande: false,
    });
  },
  ouvrirLot: (ligne) => {
    if (typeof location !== 'undefined') location.hash = `stock/l${ligne}`;
    set({
      ecran: 'stock',
      ligneLot: ligne,
      ficheOuverte: null,
      typeMouvementDemande: null,
      brutDemande: false,
    });
  },
  // La fiche du lot n'appelle jamais aller('sorties') : aller remet ligneLot à null.
  ouvrirSortie: (ligne, type, brut) => {
    if (typeof location !== 'undefined') location.hash = `sorties/l${ligne}`;
    set({
      ecran: 'sorties',
      ligneLot: ligne,
      ficheOuverte: null,
      typeMouvementDemande: type ?? null,
      brutDemande: brut ?? false,
    });
  },
  fermerLot: () => {
    if (typeof location !== 'undefined') location.hash = 'stock';
    set({
      ecran: 'stock',
      ligneLot: null,
      ficheOuverte: null,
      typeMouvementDemande: null,
      brutDemande: false,
    });
  },
  ouvrirFiche: (id) => {
    if (typeof location !== 'undefined') location.hash = `reception/f${id}`;
    set({
      ecran: 'reception',
      ligneLot: null,
      ficheOuverte: id,
      typeMouvementDemande: null,
      brutDemande: false,
    });
  },
  fermerFiche: () => {
    if (typeof location !== 'undefined') location.hash = 'reception';
    set({
      ecran: 'reception',
      ligneLot: null,
      ficheOuverte: null,
      typeMouvementDemande: null,
      brutDemande: false,
    });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    useUiStore.setState(adresseCourante());
  });
}

export const useEcran = (): Ecran => useUiStore((s) => s.ecran);
