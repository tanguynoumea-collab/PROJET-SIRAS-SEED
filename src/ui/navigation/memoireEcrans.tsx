// Ce que l'utilisatrice a laissé sur un écran : listes dépliées, lignes montrées, recherche (D-20).
// En mémoire seulement, rien n'est écrit dans le navigateur ni dans l'adresse.
//
// La valeur est lue dès le premier rendu : la hauteur laissée est rendue dans un `useLayoutEffect`
// du Shell (`defilement.ts`), la page doit déjà avoir sa longueur.
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

const Memoire = createContext<Map<string, unknown> | null>(null);

export function MemoireEcrans({ children }: { children: ReactNode }) {
  const [valeurs] = useState(() => new Map<string, unknown>());
  return <Memoire.Provider value={valeurs}>{children}</Memoire.Provider>;
}

/**
 * Un `useState` qui survit au démontage de l'écran. La clé est préfixée par l'écran et désigne un
 * seul composant. Sans `MemoireEcrans`, c'est un `useState` ordinaire.
 */
export function useEtatGarde<T>(cle: string, initial: T): [T, (suivant: T) => void] {
  const memoire = useContext(Memoire);
  const [valeur, setValeur] = useState<T>(() =>
    memoire?.has(cle) ? (memoire.get(cle) as T) : initial,
  );
  const poser = useCallback(
    (suivant: T) => {
      memoire?.set(cle, suivant);
      setValeur(suivant);
    },
    [memoire, cle],
  );
  return [valeur, poser];
}
