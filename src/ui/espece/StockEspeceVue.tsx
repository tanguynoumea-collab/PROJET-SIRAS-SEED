// Le stock d'une espèce : grammes triés, planche, plants et seuil (16.6). Aucun calcul ici.
import { AlertTriangle } from 'lucide-react';
import type { MesureSeuil } from '../../domaine/stock/stockEspece';
import type { LigneEspece } from '../../domaine/stock/syntheseTypes';
import { formaterGrammes, pluriel } from '../formats';
import { Jauge } from '../tableau/Jauge';
import { LegendeSachets, PlancheSachets } from '../tableau/PlancheSachets';
import { textePlants } from '../tableau/textesEspece';

interface Props {
  stock: LigneEspece;
  seuil: MesureSeuil | null;
}

export function StockEspeceVue({ stock, seuil }: Props) {
  return (
    <section className="carte espece-bloc">
      <h4>Stock</h4>
      <div>
        <p className="donnees fiche-grand">
          {stock.trieG === null ? '—' : formaterGrammes(stock.trieG)}
        </p>
        <p className="doux">trié disponible</p>
        {stock.brutG !== null && stock.brutG > 0 && (
          <p className="doux">+ {formaterGrammes(stock.brutG)} brut à trier</p>
        )}
      </div>
      {stock.lots > 0 && (
        <>
          {/* Un dessin, pas un second chemin vers le Stock : la liste des lots le porte. */}
          <div className="espece-sachets">
            <PlancheSachets
              disponibles={stock.disponibles}
              aTrier={stock.aTrier}
              masseInconnue={stock.masseInconnue}
            />
            <b>{pluriel(stock.lots, 'lot')}</b>
          </div>
          <LegendeSachets />
          <p>{textePlants(stock.plants)}</p>
        </>
      )}
      {seuil && (
        <div className="espece-seuil">
          <p className={seuil.sous ? 'espece-sous-seuil' : undefined}>
            {seuil.sous && <AlertTriangle aria-hidden="true" size={16} />}
            <span className="donnees">
              {formaterGrammes(seuil.trieG)} pour un seuil de {formaterGrammes(seuil.seuilG)}
            </span>
          </p>
          <Jauge rapport={seuil.rapport} ton={seuil.sous ? 'attention' : 'neutre'} />
          {/* Comme au tableau de bord : un lot à trier ne peut que faire remonter un stock sous le seuil. */}
          {seuil.sous && seuil.aVerifier && <p className="doux">Seuil à vérifier après le tri</p>}
        </div>
      )}
    </section>
  );
}
