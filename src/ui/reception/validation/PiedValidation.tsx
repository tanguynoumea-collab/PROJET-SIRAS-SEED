// Pied d'actions de la validation : confirmation de rejet, valider, rejeter, raison du blocage.
import type { Confirmation } from './BandeauxValidation';

interface Props {
  confirmation: Confirmation;
  onConfirmation: (c: Confirmation) => void;
  onRejeter: () => void;
  onValider: () => void;
  raisonBloquee: string | null;
  enCours: boolean;
  enregistrementEnCours: boolean;
  aVerifier: boolean;
  verrouillee: boolean;
}

export function PiedValidation(p: Props) {
  return (
    <>
      {p.confirmation === 'rejeter' ? (
        <div className="validation-confirmation" role="alertdialog">
          <p>Rejeter cette fiche ? Elle ne sera pas ajoutée au stock.</p>
          <div>
            <button type="button" className="btn-secondaire" onClick={p.onRejeter}>
              Rejeter la fiche
            </button>
            <button type="button" className="btn-secondaire" onClick={() => p.onConfirmation(null)}>
              Annuler
            </button>
          </div>
        </div>
      ) : null}

      <div className="validation-actions">
        <button
          type="button"
          className="btn validation-valider"
          disabled={p.raisonBloquee !== null || p.enCours || p.enregistrementEnCours}
          aria-busy={p.enCours}
          aria-describedby={p.raisonBloquee !== null ? 'raison-valider' : undefined}
          onClick={p.onValider}
        >
          {p.enCours ? 'Enregistrement…' : 'Valider et ajouter au stock'}
        </button>
        <button
          type="button"
          className="btn-secondaire"
          disabled={p.aVerifier || p.verrouillee}
          aria-describedby={p.aVerifier ? 'raison-valider' : undefined}
          onClick={() => p.onConfirmation('rejeter')}
        >
          Rejeter
        </button>
      </div>
      {p.raisonBloquee !== null && !p.enCours ? (
        <p id="raison-valider" className="validation-raison">
          {p.raisonBloquee}
        </p>
      ) : null}
    </>
  );
}
