// Menu « Autres actions » de la fiche (D-17, D-22) : en phase 6, la seule entrée est la correction de masse.
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { AutreAction } from '../../domaine/fiche/ficheLot';
import { useUiStore } from '../../store/uiStore';

const LIBELLES: Record<AutreAction, string> = {
  corriger_masse: 'Corriger la masse (ajustement)',
};

export function MenuAutresActions({
  ligne,
  actions,
}: {
  ligne: number;
  actions: readonly AutreAction[];
}) {
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const premiere = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent) => {
      if (racine.current && !racine.current.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener('mousedown', dehors);
    return () => document.removeEventListener('mousedown', dehors);
  }, [ouvert]);

  if (actions.length === 0) return null;

  const fermer = (rendreFocus: boolean) => {
    setOuvert(false);
    if (rendreFocus) bouton.current?.focus();
  };
  const choisir = (a: AutreAction) => {
    setOuvert(false);
    if (a === 'corriger_masse') {
      useUiStore.getState().ouvrirSortie(ligne, "ajustement d'inventaire");
    }
  };

  return (
    <div
      className="menu-actions"
      ref={racine}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && ouvert) {
          e.stopPropagation();
          fermer(true);
        }
      }}
    >
      <button
        type="button"
        ref={bouton}
        className="btn btn-secondaire"
        aria-haspopup="menu"
        aria-expanded={ouvert}
        onClick={() => setOuvert(!ouvert)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOuvert(true);
            setTimeout(() => premiere.current?.focus(), 0);
          }
        }}
      >
        Autres actions
        <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {ouvert ? (
        <div className="menu-actions-liste" role="menu">
          {actions.map((a, i) => (
            <button
              key={a}
              type="button"
              role="menuitem"
              className="menu-actions-entree"
              ref={i === 0 ? premiere : undefined}
              onClick={() => choisir(a)}
            >
              {LIBELLES[a]}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
