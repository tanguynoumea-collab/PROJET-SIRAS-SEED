import { Component, type ReactNode } from 'react';

export const MESSAGE_FRONTIERE =
  "Un problème a empêché d'afficher cet écran. Vos données ne sont pas touchées.";

interface Props {
  children: ReactNode;
  recharger?: () => void;
  /** Remplace le message d'écran : une carte en échec ne prend que sa place. */
  repli?: ReactNode;
}
interface Etat {
  erreur: unknown | null;
}

// Frontière d'erreur : une exception au rendu affiche un message clair, jamais une page blanche.
export class FrontiereErreur extends Component<Props, Etat> {
  state: Etat = { erreur: null };

  static getDerivedStateFromError(erreur: unknown): Etat {
    return { erreur };
  }

  componentDidCatch(erreur: unknown): void {
    console.error('[FrontiereErreur]', erreur);
  }

  render(): ReactNode {
    if (this.state.erreur === null) return this.props.children;
    if (this.props.repli !== undefined) return this.props.repli;
    return (
      <div className="frontiere-erreur" role="alert">
        <p>{MESSAGE_FRONTIERE}</p>
        <div className="frontiere-erreur-actions">
          <button
            type="button"
            className="btn"
            onClick={() => (this.props.recharger ?? (() => location.reload()))()}
          >
            Recharger
          </button>
          <button
            type="button"
            className="btn btn-secondaire"
            onClick={() => {
              location.hash = 'diagnostic';
              this.setState({ erreur: null });
            }}
          >
            Ouvrir le diagnostic
          </button>
        </div>
      </div>
    );
  }
}
