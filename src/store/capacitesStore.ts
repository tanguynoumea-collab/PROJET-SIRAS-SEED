import { create } from 'zustand';
import { NOMS_CAPACITES } from '../plateforme/types';
import type { ModePlateforme, NomCapacite, Plateforme, StatutCapacite } from '../plateforme/types';

interface CapacitesEtat {
  etat: 'chargement' | 'pret';
  plateforme: Plateforme | null;
  // Posé une seule fois au démarrage : la plateforme est ensuite figée.
  definir: (plateforme: Plateforme) => void;
}

export const capacitesStore = create<CapacitesEtat>((set, get) => ({
  etat: 'chargement',
  plateforme: null,
  definir: (plateforme) => {
    if (get().etat === 'pret') return;
    set({ etat: 'pret', plateforme });
  },
}));

export const useStatut = (nom: NomCapacite): StatutCapacite | null =>
  capacitesStore((s) => s.plateforme?.capacites[nom].statut ?? null);

export const useMode = (): ModePlateforme | null =>
  capacitesStore((s) => s.plateforme?.mode ?? null);

export const useNombreManquantes = (): number =>
  capacitesStore((s) =>
    s.plateforme
      ? NOMS_CAPACITES.filter((n) => s.plateforme?.capacites[n].statut !== 'disponible').length
      : 0,
  );
