import { useMemo } from 'react';
import { rechercher } from '../../domaine/recherche/rechercher';
import { useEtatBase } from '../../store/baseStore';

interface Props {
  valeur: string;
  onChange: (numero: string) => void;
  desactive: boolean;
  /** Vrai quand le lot est en erreur : pose aria-invalid. */
  invalide?: boolean;
  /** Ids des messages liés au champ : pose aria-describedby. */
  decritPar?: string;
}

/**
 * Champ Lot : le numéro se tape, les suggestions se choisissent par un clic (jamais de choix silencieux).
 * Annonce son état aux technologies d'assistance (aria-invalid, aria-describedby).
 */
export function ChampLot({ valeur, onChange, desactive, invalide, decritPar }: Props) {
  const etat = useEtatBase();
  const suggestions = useMemo(() => {
    if (etat.statut !== 'pret') return [];
    const v = valeur.trim();
    if (v.length < 3) return [];
    if (etat.index.occurrencesNumero.has(v)) return [];
    return rechercher(etat.index, v).slice(0, 6);
  }, [etat, valeur]);

  return (
    <div className="sortie-champ">
      <label htmlFor="sortie-lot">Lot</label>
      <input
        id="sortie-lot"
        type="text"
        autoComplete="off"
        placeholder="Numéro ou espèce"
        value={valeur}
        disabled={desactive}
        aria-invalid={invalide === true ? true : undefined}
        aria-describedby={decritPar}
        onChange={(e) => onChange(e.target.value)}
      />
      {suggestions.length > 0 ? (
        <div className="sortie-suggestions">
          {suggestions.map((l) => (
            <button
              key={l.ligne}
              type="button"
              className="btn btn-discret sortie-suggestion"
              onClick={() => onChange(l.numeroLot)}
            >
              <span className="donnees">{l.numeroGroupe}</span> {l.code ?? ''}{' '}
              {l.espece !== null ? <em>{l.espece}</em> : null} · {l.libelleStock}
              {l.numeroEnDouble ? ' · numéro en double' : ''}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
