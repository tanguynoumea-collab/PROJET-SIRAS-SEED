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

/** Les entrées qui ouvrent un geste ; les autres mènent à l'écran Sorties. */
export const GESTES_DU_MENU: ReadonlySet<AutreAction> = new Set([
  'saisir_test',
  'cloturer',
  'annuler_cloture',
]);

/** Id de la raison écrite par la fiche à côté du menu : une liste `menu` ne contient que des entrées. */
export const ID_RAISON_ACTIONS = 'fiche-raison-actions';

export function MenuAutresActions({
  ligne,
  actions,
  onChoix,
  boutonRef,
  raisonGestes = null,
  raisonSortie = null,
}: {
  ligne: number;
  actions: readonly AutreAction[];
  onChoix?: (a: AutreAction) => void;
  boutonRef?: RefObject<HTMLButtonElement | null>;
  /** Pourquoi aucun geste ne peut s'ouvrir (10.1 D-04) ; `null` : ils le peuvent. */
  raisonGestes?: string | null;
  /** Pourquoi aucune sortie ne peut s'ouvrir (10.1.1 D-04). */
  raisonSortie?: string | null;
}) {
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const boutonInterne = useRef<HTMLButtonElement>(null);
  const bouton = boutonRef ?? boutonInterne;
  const entrees = useRef<(HTMLButtonElement | null)[]>([]);
  const cibleOuverture = useRef<'premiere' | 'derniere' | null>(null);

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent) => {
      if (racine.current && !racine.current.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener('mousedown', dehors);
    return () => document.removeEventListener('mousedown', dehors);
  }, [ouvert]);

  // Focus itinérant (motif ARIA menu) : à l'ouverture au clavier, 1re ou dernière entrée.
  useEffect(() => {
    if (!ouvert || cibleOuverture.current === null) return;
    const n = entrees.current.filter(Boolean).length;
    entrees.current[cibleOuverture.current === 'premiere' ? 0 : n - 1]?.focus();
    cibleOuverture.current = null;
  }, [ouvert]);

  if (actions.length === 0) return null;

  const n = actions.length;
  const focaliser = (i: number) => entrees.current[(i + n) % n]?.focus();

  const fermer = (rendreFocus: boolean) => {
    setOuvert(false);
    if (rendreFocus) bouton.current?.focus();
  };
  const desactivee = (a: AutreAction): boolean =>
    (GESTES_DU_MENU.has(a) ? raisonGestes : raisonSortie) !== null;
  const choisir = (a: AutreAction) => {
    if (desactivee(a)) return;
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
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            cibleOuverture.current = e.key === 'ArrowDown' ? 'premiere' : 'derniere';
            if (ouvert) {
              focaliser(e.key === 'ArrowDown' ? 0 : n - 1);
              cibleOuverture.current = null;
            } else setOuvert(true);
          }
        }}
      >
        Autres actions
        <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {ouvert ? (
        <div
          className="menu-actions-liste"
          role="menu"
          onKeyDown={(e) => {
            const i = entrees.current.indexOf(document.activeElement as HTMLButtonElement);
            if (e.key === 'ArrowDown') focaliser(i + 1);
            else if (e.key === 'ArrowUp') focaliser(i - 1 + n);
            else if (e.key === 'Home') focaliser(0);
            else if (e.key === 'End') focaliser(n - 1);
            else if (e.key === 'Tab') {
              // Le défaut n'est pas empêché : le navigateur sort du menu, qui se referme.
              setTimeout(() => setOuvert(false), 0);
              return;
            } else return;
            e.preventDefault();
          }}
        >
          {actions.map((a, i) => (
            <button
              key={a}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="menu-actions-entree"
              // Pas `disabled` : le focus itinérant se perdrait sur l'entrée.
              aria-disabled={desactivee(a) ? true : undefined}
              aria-describedby={desactivee(a) ? ID_RAISON_ACTIONS : undefined}
              ref={(el) => {
                entrees.current[i] = el;
              }}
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
