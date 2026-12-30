import { useMemo, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { rechercherLots } from '../../domaine/recherche/rechercherLots';
import { cleIdentifiant } from '../../domaine/stock/identifiant';
import { useEtatBase } from '../../store/baseStore';
import { PastilleStatut } from '../stock/PastilleStatut';

interface Props {
  valeur: string;
  /** Reçoit toujours l'identifiant exact d'un lot (suggestion) ou le texte tapé. */
  onChange: (identifiant: string) => void;
  desactive: boolean;
  /** Vrai quand le lot est en erreur : pose aria-invalid. */
  invalide?: boolean;
  /** Ids des messages liés au champ : pose aria-describedby. */
  decritPar?: string;
  /** Id du champ (défaut : sortie-lot) ; permet de poser deux champs Lot sur un même écran. */
  id?: string;
  /** Libellé visible (défaut : Lot). */
  libelle?: string;
  /** Vrai : Entrée choisit parmi les propositions (champ posé dans un formulaire à envoyer). */
  entreeChoisit?: boolean;
}

/**
 * Champ Lot : l'identifiant se tape, les suggestions (identifiant, numéro ou espèce) se choisissent
 * par un clic, jamais de choix silencieux. Annonce son état aux technologies d'assistance.
 * Avec `entreeChoisit`, Entrée ne choisit que s'il ne reste qu'une proposition ; sinon la première
 * prend le focus et une seconde Entrée la choisit.
 */
export function ChampLot({
  valeur,
  onChange,
  desactive,
  invalide,
  decritPar,
  id = 'sortie-lot',
  libelle = 'Lot',
  entreeChoisit = false,
}: Props) {
  const etat = useEtatBase();
  const vue = etat.statut === 'pret' ? etat.vue : null;
  const champ = useRef<HTMLInputElement>(null);
  const liste = useRef<HTMLDivElement>(null);
  const suggestions = useMemo(() => {
    if (!vue) return [];
    const v = valeur.trim();
    if (v.length < 3) return [];
    if (vue.parCle.has(cleIdentifiant(v))) return [];
    return rechercherLots(vue.lots, v).slice(0, 6);
  }, [vue, valeur]);

  const choisir = (identifiant: string): void => {
    onChange(identifiant);
    // La proposition pressée disparaît : le focus revient au champ.
    if (entreeChoisit) champ.current?.focus();
  };

  const surTouche = (e: KeyboardEvent<HTMLInputElement>): void => {
    const [premiere] = suggestions;
    if (!entreeChoisit || e.key !== 'Enter' || premiere === undefined) return;
    e.preventDefault();
    if (e.repeat) return;
    if (suggestions.length === 1) choisir(premiere.lot.identifiant);
    else liste.current?.querySelector('button')?.focus();
  };

  return (
    <div className="sortie-champ">
      <label htmlFor={id}>{libelle}</label>
      <input
        ref={champ}
        id={id}
        type="text"
        autoComplete="off"
        placeholder="Identifiant, numéro ou espèce"
        value={valeur}
        disabled={desactive}
        aria-invalid={invalide === true ? true : undefined}
        aria-describedby={decritPar}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={surTouche}
      />
      {suggestions.length > 0 ? (
        <div ref={liste} className="sortie-suggestions">
          {suggestions.map((l) => (
            <button
              key={l.ligne}
              type="button"
              className="btn btn-discret sortie-suggestion"
              onClick={() => choisir(l.lot.identifiant)}
            >
              <span className="donnees">{l.lot.identifiant}</span>
              {' · '}
              {l.lot.espece !== null ? <em>{l.lot.espece}</em> : null}
              {' · '}
              <PastilleStatut statut={l.statut} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
