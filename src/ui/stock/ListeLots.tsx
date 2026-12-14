import type { LotCalcule } from '../../domaine/stock/vueLots';
import { PastilleStatut } from './PastilleStatut';

interface Props {
  lots: readonly LotCalcule[];
  onOuvrir: (ligne: number) => void;
}

const fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });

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
              {l.restantG === null ? '—' : `${fmt.format(l.restantG)} g`}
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
