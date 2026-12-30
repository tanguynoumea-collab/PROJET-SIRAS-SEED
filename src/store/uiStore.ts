import { create } from 'zustand';
import { FILTRE_VIDE, type FiltreStock } from '../domaine/stock/filtreStock';
import type { TypeMouvement } from '../domaine/stock/valeursV2';

/** 'espece' n'est pas dans ECRANS : sans ligne, son adresse n'a pas de sens. */
export type Ecran =
  | 'reception'
  | 'sorties'
  | 'stock'
  | 'tableau'
  | 'espece'
  | 'export'
  | 'reglages'
  | 'diagnostic'
  | 'aide';

const ECRANS: readonly Ecran[] = [
  'reception',
  'sorties',
  'stock',
  'tableau',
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
  /** '#espece/l<ligne>' : ligne de TabEspeces. */
  ligneEspece: number | null;
}

/** '#stock/l2802' -> stock, ligne 2802 ; '#reception/f<id>' -> fiche ouverte ; inconnu -> réception. */
export function analyserHash(hash: string): AdresseUi {
  const h = hash.replace(/^#/, '');
  const e = /^espece\/l([0-9]+)$/.exec(h);
  if (e) return { ecran: 'espece', ligneLot: null, ficheOuverte: null, ligneEspece: Number(e[1]) };
  const m = /^stock\/l([0-9]+)$/.exec(h);
  if (m) return { ecran: 'stock', ligneLot: Number(m[1]), ficheOuverte: null, ligneEspece: null };
  const s = /^sorties\/l([0-9]+)$/.exec(h);
  if (s) return { ecran: 'sorties', ligneLot: Number(s[1]), ficheOuverte: null, ligneEspece: null };
  const f = /^reception\/f([A-Za-z0-9_-]+)$/.exec(h);
  if (f?.[1] !== undefined)
    return { ecran: 'reception', ligneLot: null, ficheOuverte: f[1], ligneEspece: null };
  return {
    ecran: ECRANS.find((x) => x === h) ?? 'reception',
    ligneLot: null,
    ficheOuverte: null,
    ligneEspece: null,
  };
}

const adresseCourante = (): AdresseUi =>
  analyserHash(typeof location === 'undefined' ? '' : location.hash);

interface UiEtat {
  ecran: Ecran;
  ligneLot: number | null;
  ficheOuverte: string | null;
  ligneEspece: number | null;
  /** Filtre du Stock, hors de l'adresse ; survit à la navigation. */
  filtre: FiltreStock;
  /** Compte des arrivées par un visuel ou un lien : le Stock vide alors sa recherche. */
  arrivee: number;
  /** Type de mouvement demandé à l'ouverture de l'écran Sorties. */
  typeMouvementDemande: TypeMouvement | null;
  /** Sortie de brut demandée depuis la fiche (lot À trier seulement). */
  brutDemande: boolean;
  /** Arrivée par un visuel ou un lien : pose le filtre et ouvre le Stock. */
  filtrerStock: (filtre: FiltreStock) => void;
  /** Retouche du filtre sur place : ni navigation ni nouvelle arrivée. */
  changerFiltre: (filtre: FiltreStock) => void;
  aller: (ecran: Ecran) => void;
  ouvrirLot: (ligne: number) => void;
  ouvrirEspece: (ligne: number) => void;
  ouvrirSortie: (ligne: number, type?: TypeMouvement, brut?: boolean) => void;
  fermerLot: () => void;
  ouvrirFiche: (id: string) => void;
  fermerFiche: () => void;
}

export const useUiStore = create<UiEtat>((set) => ({
  ...adresseCourante(),
  filtre: FILTRE_VIDE,
  arrivee: 0,
  typeMouvementDemande: null,
  brutDemande: false,
  filtrerStock: (filtre) => {
    if (typeof location !== 'undefined') location.hash = 'stock';
    set((s) => ({
      ecran: 'stock',
      ligneLot: null,
      ficheOuverte: null,
      ligneEspece: null,
      filtre,
      arrivee: s.arrivee + 1,
      brutDemande: false,
    }));
  },
  changerFiltre: (filtre) => set({ filtre }),
  aller: (ecran) => {
    if (typeof location !== 'undefined') location.hash = ecran;
    set({
      ecran,
      ligneLot: null,
      ficheOuverte: null,
      ligneEspece: null,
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
      ligneEspece: null,
      typeMouvementDemande: null,
      brutDemande: false,
    });
  },
  ouvrirEspece: (ligne) => {
    if (typeof location !== 'undefined') location.hash = `espece/l${ligne}`;
    set({
      ecran: 'espece',
      ligneLot: null,
      ficheOuverte: null,
      ligneEspece: ligne,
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
      ligneEspece: null,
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
      ligneEspece: null,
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
      ligneEspece: null,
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
      ligneEspece: null,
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
