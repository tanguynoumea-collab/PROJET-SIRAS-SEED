// Bandeau d'alertes en tête du tableau de bord (D-20, D-23) : il compte et renvoie aux cartes.
// Des boutons, pas des liens d'ancre : l'adresse de la page pilote la navigation et ramènerait à la Réception.
import { AlertTriangle } from 'lucide-react';
import type { StockParEspece, Synthese } from '../../domaine/stock/syntheseTypes';
import { formaterNombre, pluriel } from '../formats';
import { ID_CARTE_SEUIL, ID_CARTE_VIEILLIT } from './identifiants';
import './bandeauAlertes.css';

interface Props {
  synthese: Synthese;
  versCarte: (id: string) => void;
}

/** Une des deux alertes : calculée en échec, impossible faute de donnée, ou comptée. */
type Alerte = { etat: 'echec' } | { etat: 'sans_donnee' } | { etat: 'comptee'; nombre: number };

function alerte(suivies: number, nombre: number): Alerte {
  return suivies === 0 ? { etat: 'sans_donnee' } : { etat: 'comptee', nombre };
}

function Invitation({ plusDeLots }: { plusDeLots: StockParEspece['plusDeLots'] }) {
  return (
    <section className="bandeau-alertes bandeau-alertes-invitation" aria-label="Alertes">
      <p className="bandeau-alertes-titre">Pas encore d'alerte possible</p>
      <p className="doux">
        Les alertes ont besoin du seuil minimal et de la durée de conservation de chaque espèce.
      </p>
      {plusDeLots && (
        <p className="doux">
          L'espèce qui a le plus de lots : <em>{plusDeLots.espece}</em> (
          {pluriel(plusDeLots.lots, 'lot')}).
        </p>
      )}
    </section>
  );
}

function Nombre(props: { nombre: number; libelle: string; surClic: () => void }) {
  return (
    <button type="button" className="bandeau-alertes-cible" onClick={props.surClic}>
      <AlertTriangle aria-hidden="true" size={18} />
      <span className="bandeau-alertes-nombre">{formaterNombre(props.nombre)}</span>{' '}
      <span className="bandeau-alertes-libelle">{props.libelle}</span>
    </button>
  );
}

/** Ce qui empêche une alerte : calcul en échec, ou donnée pas encore renseignée. */
function Manques({ seuil, duree }: { seuil: Alerte; duree: Alerte }) {
  return (
    <>
      {seuil.etat === 'echec' && <p className="doux">Alerte de seuil non calculée</p>}
      {duree.etat === 'echec' && <p className="doux">Alerte de durée non calculée</p>}
      {seuil.etat === 'sans_donnee' && (
        <p className="doux">Pas d'alerte de seuil : aucune espèce n'a encore de seuil minimal</p>
      )}
      {duree.etat === 'sans_donnee' && (
        <p className="doux">
          Pas d'alerte de durée : aucune espèce n'a encore de durée de conservation
        </p>
      )}
    </>
  );
}

export function BandeauAlertes({ synthese, versCarte }: Props) {
  const { stock, sousSeuil, vieillissement } = synthese;
  const seuil: Alerte = sousSeuil.ok
    ? alerte(sousSeuil.valeur.suivies, sousSeuil.valeur.sous.length)
    : { etat: 'echec' };
  const duree: Alerte = vieillissement.ok
    ? alerte(vieillissement.valeur.especesSuivies, vieillissement.valeur.visuelDepasses.nombre)
    : { etat: 'echec' };

  if (seuil.etat === 'sans_donnee' && duree.etat === 'sans_donnee') {
    return <Invitation plusDeLots={stock.ok ? stock.valeur.plusDeLots : null} />;
  }

  const sous = seuil.etat === 'comptee' ? seuil.nombre : 0;
  const depasses = duree.etat === 'comptee' ? duree.nombre : 0;
  const actif = sous > 0 || depasses > 0;
  // Un échec n'est pas une absence d'alerte : « Aucune alerte » ne le recouvre jamais.
  const rienASignaler = !actif && seuil.etat !== 'echec' && duree.etat !== 'echec';

  return (
    <section
      className={actif ? 'bandeau-alertes bandeau-alertes-actif' : 'bandeau-alertes'}
      aria-label="Alertes"
    >
      <p className="bandeau-alertes-titre">Alertes</p>
      {sous > 0 && (
        <Nombre
          nombre={sous}
          libelle={sous >= 2 ? 'espèces sous leur seuil' : 'espèce sous son seuil'}
          surClic={() => versCarte(ID_CARTE_SEUIL)}
        />
      )}
      {depasses > 0 && (
        <Nombre
          nombre={depasses}
          libelle={`${depasses >= 2 ? 'lots' : 'lot'} à la durée de conservation dépassée`}
          surClic={() => versCarte(ID_CARTE_VIEILLIT)}
        />
      )}
      {rienASignaler && <p>Aucune alerte</p>}
      <Manques seuil={seuil} duree={duree} />
    </section>
  );
}
