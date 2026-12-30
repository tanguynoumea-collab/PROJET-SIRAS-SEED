import type { LotCalcule } from '../../domaine/stock/vueLots';
import { formaterGrammes } from '../formats';
import { PastilleStatut } from './PastilleStatut';

interface Props {
  lots: readonly LotCalcule[];
  onOuvrir: (ligne: number) => void;
}

export function ListeLots({ lots, onOuvrir }: Props) {
  return (
    <ul className="liste-lots">
      {lots.map((l) => (
        <li key={l.ligne}>
          <button type="button" className="lot-ligne" onClick={() => onOuvrir(l.ligne)}>
            <span className="donnees lot-numero">
              {l.code != null ? `${l.code} · ` : ''}
              {l.numeroGroupe}
            </span>
            <span className="lot-identite">
              <span className="lot-espece">{l.lot.espece ?? 'Espèce non renseignée'}</span>
              <span className="lot-site doux">{l.lot.site ?? ''}</span>
            </span>
            <span className="donnees lot-restant">
              {l.restantG === null ? '—' : formaterGrammes(l.restantG)}
            </span>
            <span className="lot-statut">
              <PastilleStatut statut={l.statut} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
