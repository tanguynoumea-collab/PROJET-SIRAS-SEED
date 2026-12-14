// Menu « Autres actions » de la fiche (D-10, §15.5) : test, sortie de brut, correction de masse,
// clôture et annulation de clôture, selon le statut du lot.
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { RefObject } from 'react';
import type { AutreAction } from '../../domaine/fiche/ficheLot';
import { gesteStore } from '../../store/gesteStore';
import { useUiStore } from '../../store/uiStore';

const LIBELLES: Record<AutreAction, string> = {
  saisir_test: 'Saisir un test',
  sortie_brut: 'Sortie de brut…',
  corriger_masse: 'Corriger la masse (ajustement)',
  cloturer: 'Clôturer le lot…',
  annuler_cloture: 'Annuler la clôture…',
};

export function MenuAutresActions({
  ligne,
  actions,
  onChoix,
  boutonRef,
}: {
  ligne: number;
  actions: readonly AutreAction[];
  onChoix?: (a: AutreAction) => void;
  boutonRef?: RefObject<HTMLButtonElement | null>;
}) {
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const boutonInterne = useRef<HTMLButtonElement>(null);
  const bouton = boutonRef ?? boutonInterne;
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
    onChoix?.(a);
    switch (a) {
      case 'corriger_masse':
        useUiStore.getState().ouvrirSortie(ligne, "ajustement d'inventaire");
        break;
      case 'sortie_brut':
        useUiStore.getState().ouvrirSortie(ligne, undefined, true);
        break;
      case 'cloturer':
        gesteStore.getState().ouvrir('cloture', ligne);
        break;
      case 'annuler_cloture':
        gesteStore.getState().ouvrir('annulation_cloture', ligne);
        break;
      case 'saisir_test':
        gesteStore.getState().ouvrir('test', ligne);
        break;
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
