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
  } = props;
  const lieuDate = [site, dateReception].filter((v) => v != null && v !== '').join(' · ');
  return (
    <div className={`etiquette etiquette-${variante}`}>
      <p className="donnees etiquette-numero">
        {code != null ? `${code} · ` : ''}
        {numeroGroupe}
      </p>
      <p className="etiquette-espece">{espece ?? 'Espèce non renseignée'}</p>
      {lieuDate !== '' ? <p className="donnees etiquette-detail">{lieuDate}</p> : null}
      {masseTriee != null ? (
        <p className="donnees etiquette-detail">Masse triée {masseTriee}</p>
      ) : null}
      {tampon != null && tampon !== '' ? (
        <span className={`tampon tampon-${famille ?? 'cloture'}`}>{tampon}</span>
      ) : null}
    </div>
  );
}
