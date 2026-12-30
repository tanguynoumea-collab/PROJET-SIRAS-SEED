// Dix lignes puis « Afficher plus », partagé par les cartes du tableau de bord.
import { useState, type Key, type ReactNode } from 'react';

interface Props<T> {
  elements: readonly T[];
  cle: (element: T) => Key;
  rendu: (element: T) => ReactNode;
  pas?: number;
  className?: string;
}

export function ListeProgressive<T>({ elements, cle, rendu, pas = 10, className }: Props<T>) {
  const [limite, setLimite] = useState(pas);
  return (
    <>
      <ul className={className}>
        {elements.slice(0, limite).map((e) => (
          <li key={cle(e)}>{rendu(e)}</li>
        ))}
      </ul>
      {elements.length > limite && (
        <button type="button" className="btn btn-discret" onClick={() => setLimite(limite + pas)}>
          Afficher plus
        </button>
      )}
    </>
  );
}
