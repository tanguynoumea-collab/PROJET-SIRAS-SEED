// En-tête de navigation de la fiche en validation : un seul bouton de retour (07.1 D-27).
export function EnteteValidation({ titre, onRetour }: { titre: string; onRetour: () => void }) {
  return (
    <div className="validation-entete">
      <button type="button" className="btn-secondaire" onClick={onRetour}>
        ← File
      </button>
      <h2>{titre}</h2>
    </div>
  );
}
