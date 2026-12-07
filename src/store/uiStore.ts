import { create } from 'zustand';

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
  aller: (ecran: Ecran) => void;
  ouvrirLot: (ligne: number) => void;
  ouvrirSortie: (ligne: number) => void;
  fermerLot: () => void;
  ouvrirFiche: (id: string) => void;
  fermerFiche: () => void;
}

export const useUiStore = create<UiEtat>((set) => ({
  ...adresseCourante(),
  aller: (ecran) => {
    if (typeof location !== 'undefined') location.hash = ecran;
    set({ ecran, ligneLot: null, ficheOuverte: null });
  },
  ouvrirLot: (ligne) => {
    if (typeof location !== 'undefined') location.hash = `stock/l${ligne}`;
    set({ ecran: 'stock', ligneLot: ligne, ficheOuverte: null });
  },
  // La fiche du lot n'appelle jamais aller('sorties') : aller remet ligneLot à null.
  ouvrirSortie: (ligne) => {
    if (typeof location !== 'undefined') location.hash = `sorties/l${ligne}`;
    set({ ecran: 'sorties', ligneLot: ligne, ficheOuverte: null });
  },
  fermerLot: () => {
    if (typeof location !== 'undefined') location.hash = 'stock';
    set({ ecran: 'stock', ligneLot: null, ficheOuverte: null });
  },
  ouvrirFiche: (id) => {
    if (typeof location !== 'undefined') location.hash = `reception/f${id}`;
    set({ ecran: 'reception', ligneLot: null, ficheOuverte: id });
  },
  fermerFiche: () => {
    if (typeof location !== 'undefined') location.hash = 'reception';
    set({ ecran: 'reception', ligneLot: null, ficheOuverte: null });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    useUiStore.setState(adresseCourante());
  });
}

export const useEcran = (): Ecran => useUiStore((s) => s.ecran);
