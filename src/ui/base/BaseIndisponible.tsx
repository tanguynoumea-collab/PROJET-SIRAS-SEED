// Base en erreur, pour les écrans qui en lisent les lots (04.5 D-09) : la raison et une action.
import { baseStore, type EtatBase } from '../../store/baseStore';

interface Props {
  etat: Extract<EtatBase, { statut: 'erreur' }>;
  /** Nom de l'écran, annoncé avec l'alerte. */
  libelle: string;
}

export function BaseIndisponible({ etat, libelle }: Props) {
  return (
    <section className="carte" role="alert" aria-label={libelle}>
      {etat.code === 'format_ancien' ? (
        <p>{etat.message}</p>
      ) : (
        <>
          <p>Votre base n&apos;a pas pu être ouverte : {etat.message}</p>
          <button
            type="button"
            className="btn"
            onClick={() => void baseStore.getState().reessayer()}
          >
            Réessayer
          </button>
        </>
      )}
    </section>
  );
}
