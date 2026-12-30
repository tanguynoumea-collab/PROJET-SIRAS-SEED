// Dix lignes puis « Afficher plus », partagé par les cartes du tableau de bord.
import { useState, type Key, type ReactNode } from 'react';

interface Props<T> {
  elements: readonly T[];
  cle: (element: T) => Key;
  rendu: (element: T) => ReactNode;
  pas?: number;
  className?: string;
  /** Nombre de lignes tenu par l'appelant, avec `onLimite` ; sinon la liste le tient elle-même. */
  limite?: number;
  onLimite?: (limite: number) => void;
}

export function ListeProgressive<T>({
  elements,
  cle,
  rendu,
  pas = 10,
  className,
  limite: limiteFournie,
  onLimite,
}: Props<T>) {
  const [limiteLocale, setLimiteLocale] = useState(pas);
  const limite = limiteFournie ?? limiteLocale;
  const changerLimite = onLimite ?? setLimiteLocale;
  return (
    <>
      <ul className={className}>
        {elements.slice(0, limite).map((e) => (
          <li key={cle(e)}>{rendu(e)}</li>
        ))}
      </ul>
      {elements.length > limite && (
        <button
          type="button"
          className="btn btn-discret"
          onClick={() => changerLimite(limite + pas)}
        >
          Afficher plus
        </button>
      )}
    </>
  );
}
