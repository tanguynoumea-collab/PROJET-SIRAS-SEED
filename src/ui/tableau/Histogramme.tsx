// Lots encore en stock par année de réception (D-11). Une colonne par année, chacune un bouton.
import type { FiltreStock } from '../../domaine/stock/filtreStock';
import type { ColonneAnnee } from '../../domaine/stock/syntheseTypes';
import { formaterNombre, pluriel } from '../formats';

interface Props {
  colonnes: ColonneAnnee[];
  onOuvrirStock: (filtre: FiltreStock) => void;
}

const HAUTEUR_MIN = 2;

function Colonne({
  colonne,
  maximum,
  onOuvrirStock,
}: { colonne: ColonneAnnee; maximum: number } & Pick<Props, 'onOuvrirStock'>) {
  const { annee, visuel } = colonne;
  const { nombre } = visuel;
  const hauteur = nombre > 0 ? Math.max(HAUTEUR_MIN, (nombre / maximum) * 100) : 0;
  const contenu = (
    <>
      <span>{formaterNombre(nombre)}</span>
      <svg aria-hidden="true" className="histo-barre" width="20" height="80">
        <rect y={`${100 - hauteur}%`} width="100%" height={`${hauteur}%`} rx="2" />
      </svg>
      <span className="histo-annee">
        {annee === null ? 'sans date' : `'${String(annee).slice(2)}`}
      </span>
    </>
  );
  if (nombre === 0) return <div className="histo-colonne">{contenu}</div>;
  return (
    <button
      type="button"
      className="histo-colonne"
      aria-label={`${annee ?? 'Sans date de réception'} : ${pluriel(nombre, 'lot')}`}
      onClick={() => onOuvrirStock(visuel.filtre)}
    >
      {contenu}
    </button>
  );
}

export function Histogramme({ colonnes, onOuvrirStock }: Props) {
  const maximum = Math.max(1, ...colonnes.map((c) => c.visuel.nombre));
  return (
    <div className="histo-defilement">
      <div className="histo">
        {colonnes.map((c) => (
          <Colonne
            key={c.annee ?? 'sans-date'}
            colonne={c}
            maximum={maximum}
            onOuvrirStock={onOuvrirStock}
          />
        ))}
      </div>
    </div>
  );
}
