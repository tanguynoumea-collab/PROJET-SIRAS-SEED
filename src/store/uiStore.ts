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

function ecranDepuisHash(): Ecran {
  const hash = typeof location === 'undefined' ? '' : location.hash.replace(/^#/, '');
  return ECRANS.find((e) => e === hash) ?? 'reception';
}

interface UiEtat {
  ecran: Ecran;
  aller: (ecran: Ecran) => void;
}

export const useUiStore = create<UiEtat>((set) => ({
  ecran: ecranDepuisHash(),
  aller: (ecran) => {
    if (typeof location !== 'undefined') location.hash = ecran;
    set({ ecran });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    useUiStore.setState({ ecran: ecranDepuisHash() });
  });
}

export const useEcran = (): Ecran => useUiStore((s) => s.ecran);
