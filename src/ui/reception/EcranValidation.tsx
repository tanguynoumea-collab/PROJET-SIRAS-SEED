// Bouchon de l'écran de validation d'une fiche : remplacé intégralement en 03-08.
import { useUiStore } from '../../store/uiStore';

export function EcranValidation({ ficheId }: { ficheId: string }) {
  const fermerFiche = useUiStore((s) => s.fermerFiche);
  return (
    <section aria-label="Validation de la fiche" data-fiche={ficheId}>
      <h2>Validation de la fiche</h2>
      <button type="button" onClick={fermerFiche}>
        Retour à la file
      </button>
    </section>
  );
}
