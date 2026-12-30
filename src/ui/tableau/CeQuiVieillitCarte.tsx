// Carte « Ce qui vieillit » (TDB-03, D-10, D-11). L'ordre des lots dépassés vient du calcul.
import { AlertTriangle } from 'lucide-react';
import { useId } from 'react';
import type { FiltreStock } from '../../domaine/stock/filtreStock';
import type { LotAge, Vieillissement } from '../../domaine/stock/syntheseTypes';
import { formaterNombre, pluriel } from '../formats';
import { useEtatGarde } from '../navigation/memoireEcrans';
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
  onOuvrirEspece: (ligne: number) => void;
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
  const [limite, setLimite] = useEtatGarde('tableau.vieillit.depasses', 10);
  if (depasses.length === 0) return <p>Aucun lot n'a dépassé sa durée</p>;
  const { nombre, filtre } = visuelDepasses;
  return (
    <>
      <button type="button" className="lien-carte" onClick={() => onOuvrirStock(filtre)}>
        {nombre > 1 ? `Voir les ${pluriel(nombre, 'lot')}` : 'Voir le lot'}
      </button>
      <ListeProgressive
        limite={limite}
        onLimite={setLimite}
        className="carte-liste"
        elements={depasses}
        cle={(l) => l.ligne}
        rendu={(l) => <Ligne lot={l} onOuvrirLot={onOuvrirLot} />}
      />
    </>
  );
}

type EspeceSansDuree = Vieillissement['especesSansDuree'][number];

function LigneSansDuree({
  espece,
  onOuvrirEspece,
}: { espece: EspeceSansDuree } & Pick<Props, 'onOuvrirEspece'>) {
  const etat = espece.illisible ? 'illisible' : 'non renseigné';
  const accord = espece.illisible ? 'illisible' : 'non renseignée';
  return (
    <button
      type="button"
      className="ligne-carte"
      aria-label={`Ouvrir la fiche de ${espece.espece} : durée de conservation ${accord}`}
      onClick={() => onOuvrirEspece(espece.ligne)}
    >
      <span className="ligne-carte-nom">{espece.espece}</span>
      <span className="doux">{pluriel(espece.lots, 'lot')}</span>
      <span className="ligne-carte-etat doux">{etat}</span>
    </button>
  );
}

/** Les espèces en stock sans durée valide, une par une (D-28). La liste vient du calcul. */
function SansDuree({
  especes,
  onOuvrirEspece,
}: { especes: Vieillissement['especesSansDuree'] } & Pick<Props, 'onOuvrirEspece'>) {
  const id = useId();
  const [ouvert, setOuvert] = useEtatGarde('tableau.vieillit.sansDuree.ouvert', false);
  const [limite, setLimite] = useEtatGarde('tableau.vieillit.sansDuree.limite', 10);
  const n = especes.length;
  return (
    <div>
      <button
        type="button"
        className="lien-carte"
        aria-expanded={ouvert}
        aria-controls={id}
        onClick={() => setOuvert(!ouvert)}
      >
        Durée de conservation non renseignée pour {pluriel(n, 'espèce')} en stock
      </button>
      <p className="doux">{n > 1 ? 'Leurs' : 'Ses'} lots ne sont pas classés.</p>
      <div id={id} hidden={!ouvert}>
        {ouvert && (
          <ListeProgressive
            limite={limite}
            onLimite={setLimite}
            className="carte-liste"
            elements={especes}
            cle={(e) => e.cle}
            rendu={(e) => <LigneSansDuree espece={e} onOuvrirEspece={onOuvrirEspece} />}
          />
        )}
      </div>
    </div>
  );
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
      {especesSansDuree.length > 0 && (
        <SansDuree especes={especesSansDuree} onOuvrirEspece={props.onOuvrirEspece} />
      )}
      {illisibles.length > 0 && (
        <p className="doux">Durée illisible dans le classeur : {listeNoms(illisibles)}</p>
      )}
    </section>
  );
}
