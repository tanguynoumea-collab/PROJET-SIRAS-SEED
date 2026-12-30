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
  onRenseigner: (ligne: number) => void;
  /** Pourquoi une modification ne peut pas s'ouvrir ; absente : elle le peut (10.1 D-04). */
  raisonRenseigner?: string | null;
}

/** Une des deux alertes : calculée en échec, impossible faute de donnée, ou comptée. */
type Alerte =
  | { etat: 'echec' }
  | { etat: 'sans_donnee'; illisible: boolean }
  | { etat: 'comptee'; nombre: number };

function alerte(suivies: number, nombre: number, illisibles: string[]): Alerte {
  return suivies === 0
    ? { etat: 'sans_donnee', illisible: illisibles.length > 0 }
    : { etat: 'comptee', nombre };
}

interface InvitationProps {
  plusDeLots: StockParEspece['plusDeLots'];
  seuilsIllisibles: boolean;
  dureesIllisibles: boolean;
  onRenseigner: (ligne: number) => void;
  raisonRenseigner: string | null;
}

function Invitation(props: InvitationProps) {
  const { plusDeLots, seuilsIllisibles, dureesIllisibles, onRenseigner, raisonRenseigner } = props;
  return (
    <section className="bandeau-alertes bandeau-alertes-invitation" aria-label="Alertes">
      <p className="bandeau-alertes-titre">Pas encore d'alerte possible</p>
      <p className="doux">
        Les alertes ont besoin du seuil minimal et de la durée de conservation de chaque espèce.
      </p>
      {seuilsIllisibles && <p className="doux">Seuils illisibles dans le classeur</p>}
      {dureesIllisibles && <p className="doux">Durées illisibles dans le classeur</p>}
      {plusDeLots && (
        <>
          <button
            type="button"
            className="btn"
            disabled={raisonRenseigner !== null}
            aria-describedby={raisonRenseigner !== null ? 'renseigner-raison' : undefined}
            onClick={() => onRenseigner(plusDeLots.ligne)}
          >
            {/* Un seul élément : sinon le bouton, en flex, perdrait l'espace avant le nom. */}
            <span>
              Renseigner <em>{plusDeLots.espece}</em>
            </span>
          </button>
          {raisonRenseigner !== null && (
            <p id="renseigner-raison" className="doux">
              {raisonRenseigner}
            </p>
          )}
          <p className="doux">{pluriel(plusDeLots.lots, 'lot')} : l'espèce qui en a le plus.</p>
        </>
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
        <p className="doux">
          Pas d'alerte de seuil :{' '}
          {seuil.illisible
            ? 'les seuils du classeur sont illisibles'
            : "aucune espèce n'a encore de seuil minimal"}
        </p>
      )}
      {duree.etat === 'sans_donnee' && (
        <p className="doux">
          Pas d'alerte de durée :{' '}
          {duree.illisible
            ? 'les durées du classeur sont illisibles'
            : "aucune espèce n'a encore de durée de conservation"}
        </p>
      )}
    </>
  );
}

export function BandeauAlertes({
  synthese,
  versCarte,
  onRenseigner,
  raisonRenseigner = null,
}: Props) {
  const { stock, sousSeuil, vieillissement } = synthese;
  const seuil: Alerte = sousSeuil.ok
    ? alerte(sousSeuil.valeur.suivies, sousSeuil.valeur.sous.length, sousSeuil.valeur.illisibles)
    : { etat: 'echec' };
  const duree: Alerte = vieillissement.ok
    ? alerte(
        vieillissement.valeur.especesSuivies,
        vieillissement.valeur.visuelDepasses.nombre,
        vieillissement.valeur.illisibles,
      )
    : { etat: 'echec' };

  if (seuil.etat === 'sans_donnee' && duree.etat === 'sans_donnee') {
    return (
      <Invitation
        plusDeLots={stock.ok ? stock.valeur.plusDeLots : null}
        seuilsIllisibles={seuil.illisible}
        dureesIllisibles={duree.illisible}
        onRenseigner={onRenseigner}
        raisonRenseigner={raisonRenseigner}
      />
    );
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
