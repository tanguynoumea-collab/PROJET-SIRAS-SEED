// Le jour local, seule lecture de l'heure pour les calculs : le domaine reçoit « aujourd'hui » en
// paramètre. L'app peut rester ouverte la nuit : le jour est relu au retour sur l'onglet.
import { useSyncExternalStore } from 'react';
import { serieDuJourLocal } from '../domaine/dates/serie';
import type { SerieExcel } from '../domaine/modele/types';

function abonner(prevenir: () => void): () => void {
  document.addEventListener('visibilitychange', prevenir);
  window.addEventListener('focus', prevenir);
  return () => {
    document.removeEventListener('visibilitychange', prevenir);
    window.removeEventListener('focus', prevenir);
  };
}

/** Un nombre : l'instantané reste le même toute la journée. */
const instantane = (): SerieExcel => serieDuJourLocal(new Date());

export function useJourLocal(): SerieExcel {
  return useSyncExternalStore(abonner, instantane);
}
