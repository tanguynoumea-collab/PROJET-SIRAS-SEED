// Une espèce : son nom, sa planche (qui ouvre le Stock), ses grammes et ce qu'ils promettent.
import type { FiltreStock } from '../../domaine/stock/filtreStock';
import type { LigneEspece } from '../../domaine/stock/syntheseTypes';
import { formaterGrammes, pluriel } from '../formats';
import { PlancheSachets } from './PlancheSachets';
import { nomPlanche, textePlants } from './textesEspece';

interface Props {
  ligne: LigneEspece;
  onOuvrirStock: (filtre: FiltreStock) => void;
}

export function LigneEspeceVue({ ligne, onOuvrirStock }: Props) {
  return (
    <div className="espece">
      {/* Texte simple : le seul endroit à changer quand le nom ouvrira la fiche de l'espèce. */}
      <span className="espece-nom">{ligne.espece}</span>
      {ligne.lots > 0 && (
        <button
          type="button"
          className="espece-planche"
          aria-label={nomPlanche(ligne)}
          onClick={() => onOuvrirStock(ligne.visuel.filtre)}
        >
          <PlancheSachets
            disponibles={ligne.disponibles}
            aTrier={ligne.aTrier}
            masseInconnue={ligne.masseInconnue}
          />
        </button>
      )}
      <span className="espece-grammes donnees">
        {ligne.trieG === null ? '—' : formaterGrammes(ligne.trieG)}
        {ligne.brutG !== null && ligne.brutG > 0 && (
          <small>+ {formaterGrammes(ligne.brutG)} brut</small>
        )}
      </span>
      <span className="espece-detail doux">
        {ligne.lots === 0 ? (
          'Aucun lot en stock'
        ) : (
          <>
            <b>{pluriel(ligne.lots, 'lot')}</b> · {textePlants(ligne.plants)}
          </>
        )}
      </span>
    </div>
  );
}
