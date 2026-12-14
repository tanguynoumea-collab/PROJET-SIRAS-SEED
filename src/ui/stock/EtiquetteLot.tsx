import type { FamilleStatut } from '../../domaine/stock/vueLots';

// Étiquette kraft : élément signature de l'app. Réutilisable en phase 3 (variante fantôme = lot en cours de saisie).
interface Props {
  code: string | null;
  numeroGroupe: string;
  espece: string | null;
  site: string | null;
  dateReception: string | null;
  masseTriee: string | null;
  variante?: 'fiche' | 'fantome';
  /** Tampon statique de statut (D-11) ; aucun pour Disponible. */
  tampon?: string | null;
  famille?: FamilleStatut;
  /** Aperçu : le tampon est en train de partir (geste en cours de saisie). */
  tamponSortant?: boolean;
  /** Le tampon tombe (400 ms au plus, aucune animation si l'utilisatrice les réduit). */
  tamponTombe?: boolean;
}

export function EtiquetteLot(props: Props) {
  const {
    code,
    numeroGroupe,
    espece,
    site,
    dateReception,
    masseTriee,
    variante = 'fiche',
    tampon,
    famille,
    tamponSortant,
    tamponTombe,
  } = props;
  const lieuDate = [site, dateReception].filter((v) => v != null && v !== '').join(' · ');
  return (
    <div className={`etiquette etiquette-${variante}`}>
      <div className="etiquette-tete">
        <p className="donnees etiquette-numero">
          {code != null ? `${code} · ` : ''}
          {numeroGroupe}
        </p>
        {tampon != null && tampon !== '' ? (
          <span
            className={[
              'tampon',
              `tampon-${famille ?? 'cloture'}`,
              tamponSortant === true ? 'tampon-sortant' : '',
              tamponTombe === true ? 'tampon-tombe' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {tampon}
          </span>
        ) : null}
      </div>
      <p className="etiquette-espece">{espece ?? 'Espèce non renseignée'}</p>
      {lieuDate !== '' ? <p className="donnees etiquette-detail">{lieuDate}</p> : null}
      {masseTriee != null ? (
        <p className="donnees etiquette-detail">Masse triée {masseTriee}</p>
      ) : null}
    </div>
  );
}
