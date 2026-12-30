// Carte « Sous le seuil » (ALR-01, D-09, D-23). L'ordre vient du calcul.
import { AlertTriangle } from 'lucide-react';
import type { FiltreStock } from '../../domaine/stock/filtreStock';
import type { LigneSeuil, SousLeSeuil } from '../../domaine/stock/syntheseTypes';
import { formaterGrammes, formaterNombre, pluriel } from '../formats';
import { ID_CARTE_SEUIL } from './identifiants';
import { Jauge } from './Jauge';
import { ListeProgressive } from './ListeProgressive';
import { listeNoms } from './listeNoms';
import './cartesDroite.css';

interface Props {
  valeur: SousLeSeuil;
  onOuvrirStock: (filtre: FiltreStock) => void;
}

function Ligne({ ligne, onOuvrirStock }: { ligne: LigneSeuil } & Pick<Props, 'onOuvrirStock'>) {
  const { espece, trieG, seuilG, visuel } = ligne;
  const contenu = (
    <>
      <span className="ligne-carte-nom">{espece}</span>
      <span className="ligne-carte-mesure">
        <AlertTriangle aria-hidden="true" size={16} />
        <span className="donnees">
          {formaterNombre(trieG)} / {formaterGrammes(seuilG)}
        </span>
      </span>
      <Jauge rapport={ligne.rapport} ton="attention" />
    </>
  );
  const lots = visuel && (visuel.nombre > 1 ? `les ${pluriel(visuel.nombre, 'lot')}` : 'le lot');
  return (
    <>
      {visuel ? (
        <button
          type="button"
          className="ligne-carte"
          aria-label={`Voir ${lots} de ${espece} : ${formaterGrammes(trieG)} pour un seuil de ${formaterGrammes(seuilG)}`}
          onClick={() => onOuvrirStock(visuel.filtre)}
        >
          {contenu}
        </button>
      ) : (
        <div className="ligne-carte">
          {contenu}
          <span className="doux">Aucun lot en stock</span>
        </div>
      )}
      {ligne.aVerifier && <p className="doux">Seuil à vérifier après le tri</p>}
    </>
  );
}

export function SousLeSeuilCarte({ valeur, onOuvrirStock }: Props) {
  const { suivies, sous, illisibles } = valeur;
  return (
    <section className="carte tableau-carte">
      <div className="carte-tete">
        <h3 id={ID_CARTE_SEUIL} tabIndex={-1}>
          Sous le seuil
        </h3>
        {suivies > 0 && (
          <span className="doux">
            {formaterNombre(sous.length)} sur {pluriel(suivies, 'espèce suivie', 'espèces suivies')}
          </span>
        )}
      </div>
      {suivies === 0 && illisibles.length > 0 && <p>Aucun seuil minimal lisible</p>}
      {suivies === 0 && illisibles.length === 0 && (
        <div className="carte-invite">
          <p>Aucune espèce n'a encore de seuil minimal</p>
          <p className="doux">
            Dès qu'un seuil est renseigné, l'app compare le stock trié à ce seuil.
          </p>
        </div>
      )}
      {suivies > 0 && sous.length === 0 && (
        <p>Toutes les espèces suivies sont au-dessus de leur seuil</p>
      )}
      {sous.length > 0 && (
        <ListeProgressive
          className="carte-liste"
          elements={sous}
          cle={(l) => l.cle}
          rendu={(l) => <Ligne ligne={l} onOuvrirStock={onOuvrirStock} />}
        />
      )}
      {illisibles.length > 0 && (
        <p className="doux">Seuil illisible dans le classeur : {listeNoms(illisibles)}</p>
      )}
    </section>
  );
}
