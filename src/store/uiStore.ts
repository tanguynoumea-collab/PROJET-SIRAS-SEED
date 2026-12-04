import { create } from 'zustand';

export type Ecran = 'reception' | 'sorties' | 'stock' | 'export' | 'reglages' | 'diagnostic';

const ECRANS: readonly Ecran[] = [
  'reception',
  'sorties',
  'stock',
  'export',
  'reglages',
  'diagnostic',
];

export interface AdresseUi {
  ecran: Ecran;
  ligneLot: number | null;
}

/** '#stock/l2802' -> stock, ligne 2802 ; '#stock' -> stock, aucun lot ; inconnu -> réception. */
export function analyserHash(hash: string): AdresseUi {
  const h = hash.replace(/^#/, '');
  const m = /^stock\/l([0-9]+)$/.exec(h);
  if (m) return { ecran: 'stock', ligneLot: Number(m[1]) };
  return { ecran: ECRANS.find((e) => e === h) ?? 'reception', ligneLot: null };
}

const adresseCourante = (): AdresseUi =>
  analyserHash(typeof location === 'undefined' ? '' : location.hash);

interface UiEtat {
  ecran: Ecran;
  ligneLot: number | null;
  aller: (ecran: Ecran) => void;
  ouvrirLot: (ligne: number) => void;
  fermerLot: () => void;
}

export const useUiStore = create<UiEtat>((set) => ({
  ...adresseCourante(),
  aller: (ecran) => {
    if (typeof location !== 'undefined') location.hash = ecran;
    set({ ecran, ligneLot: null });
  },
  ouvrirLot: (ligne) => {
    if (typeof location !== 'undefined') location.hash = `stock/l${ligne}`;
    set({ ecran: 'stock', ligneLot: ligne });
  },
  fermerLot: () => {
    if (typeof location !== 'undefined') location.hash = 'stock';
    set({ ecran: 'stock', ligneLot: null });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    useUiStore.setState(adresseCourante());
  });
}

export const useEcran = (): Ecran => useUiStore((s) => s.ecran);
