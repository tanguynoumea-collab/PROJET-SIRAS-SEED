// Les lots encore en stock d'une espèce : dix lignes, puis le Stock (D-16).
import type { LotCalcule } from '../../domaine/stock/vueLots';
import { pluriel } from '../formats';
import { ListeLots } from '../stock/ListeLots';
import '../tableau/cartesDroite.css';

const LIGNES = 10;

interface Props {
  lots: readonly LotCalcule[];
  /** Tous statuts confondus. */
  lotsTous: number;
  onOuvrirLot: (ligne: number) => void;
  onVoirStock: () => void;
}

export function LotsEspeceVue({ lots, lotsTous, onOuvrirLot, onVoirStock }: Props) {
  return (
    <section className="carte espece-bloc">
      <h4>Lots en stock</h4>
      {lots.length === 0 ? (
        <p className="doux">
          {lotsTous === 0 ? 'Aucun lot de cette espèce' : 'Plus aucun lot en stock'}
        </p>
      ) : (
        <ListeLots lots={lots.slice(0, LIGNES)} onOuvrir={onOuvrirLot} />
      )}
      {lots.length > LIGNES && (
        <button type="button" className="lien-carte" onClick={onVoirStock}>
          Voir les {pluriel(lots.length, 'lot')} dans le Stock
        </button>
      )}
    </section>
  );
}
