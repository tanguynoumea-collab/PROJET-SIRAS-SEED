// Carte « Ce qui vieillit » (TDB-03, D-10, D-11). L'ordre des lots dépassés vient du calcul.
import { AlertTriangle } from 'lucide-react';
import type { FiltreStock } from '../../domaine/stock/filtreStock';
import type { LotAge, Vieillissement } from '../../domaine/stock/syntheseTypes';
import { formaterNombre, pluriel } from '../formats';
import { Histogramme } from './Histogramme';
import { ID_CARTE_VIEILLIT } from './identifiants';
import { Jauge } from './Jauge';
import { ListeProgressive } from './ListeProgressive';
import { listeNoms } from './listeNoms';
import './cartesDroite.css';

interface Props {
  valeur: Vieillissement;
  onOuvrirStock: (filtre: FiltreStock) => void;
  onOuvrirLot: (ligne: number) => void;
}

/** L'âge est en mois révolus, le dépassement au jour près : deux nombres égaux s'expliquent (D-29). */
function age({ ageMois, dureeMois }: LotAge): string {
  if (ageMois !== dureeMois) {
    return `${formaterNombre(ageMois)} / ${formaterNombre(dureeMois)} mois`;
  }
  const depasses = dureeMois > 1 ? 'dépassés' : 'dépassé';
  return `${formaterNombre(dureeMois)} mois ${depasses} depuis moins d'un mois`;
}

function Ligne({ lot, onOuvrirLot }: { lot: LotAge } & Pick<Props, 'onOuvrirLot'>) {
  return (
    <button type="button" className="ligne-carte" onClick={() => onOuvrirLot(lot.ligne)}>
      <span>
        <span className="donnees">
          {lot.code ? `${lot.code} · ${lot.numeroGroupe}` : lot.numeroGroupe}
        </span>{' '}
        <span className="ligne-carte-nom">{lot.espece}</span>
      </span>
      <span className="ligne-carte-mesure">
        <AlertTriangle aria-hidden="true" size={16} />
        <span className="donnees">{age(lot)}</span>
      </span>
      <Jauge rapport={lot.rapport} ton="attention" />
    </button>
  );
}

function Depasses({ valeur, onOuvrirStock, onOuvrirLot }: Props) {
  const { depasses, visuelDepasses } = valeur;
  if (depasses.length === 0) return <p>Aucun lot n'a dépassé sa durée</p>;
  const { nombre, filtre } = visuelDepasses;
  return (
    <>
      <button type="button" className="lien-carte" onClick={() => onOuvrirStock(filtre)}>
        {nombre > 1 ? `Voir les ${pluriel(nombre, 'lot')}` : 'Voir le lot'}
      </button>
      <ListeProgressive
        className="carte-liste"
        elements={depasses}
        cle={(l) => l.ligne}
        rendu={(l) => <Ligne lot={l} onOuvrirLot={onOuvrirLot} />}
      />
    </>
  );
}

function phraseSansDuree(n: number): string {
  const debut = `Durée de conservation non renseignée pour ${pluriel(n, 'espèce')} en stock`;
  return `${debut} : ${n > 1 ? 'leurs' : 'ses'} lots ne sont pas classés.`;
}

export function CeQuiVieillitCarte(props: Props) {
  const { histogramme, especesSuivies, especesSansDuree, illisibles } = props.valeur;
  const vide = histogramme.length === 0;
  return (
    <section className="carte tableau-carte">
      <h3 id={ID_CARTE_VIEILLIT} tabIndex={-1}>
        Ce qui vieillit
      </h3>
      {vide ? (
        <p>Aucun lot en stock</p>
      ) : (
        <>
          {especesSuivies > 0 && <Depasses {...props} />}
          <p className="doux">Âge des lots encore en stock, par année de réception</p>
          <Histogramme colonnes={histogramme} onOuvrirStock={props.onOuvrirStock} />
        </>
      )}
      {especesSuivies === 0 && illisibles.length > 0 && <p>Aucune durée de conservation lisible</p>}
      {especesSuivies === 0 && illisibles.length === 0 && (
        <p className="carte-invite doux">
          Pour savoir lesquels sont trop vieux, il faut la durée de conservation des espèces.
        </p>
      )}
      {especesSuivies > 0 && especesSansDuree.length > 0 && (
        <p className="doux">{phraseSansDuree(especesSansDuree.length)}</p>
      )}
      {illisibles.length > 0 && (
        <p className="doux">Durée illisible dans le classeur : {listeNoms(illisibles)}</p>
      )}
    </section>
  );
}
