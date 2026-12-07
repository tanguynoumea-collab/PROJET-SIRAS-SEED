// Emplacement provisoire (tâche 1) : remplacé par les champs fichier et le dépôt en tâche 2.
export function AjoutPhotos({ variante }: { variante: 'principal' | 'compact' }) {
  return variante === 'principal' ? (
    <>
      <button type="button" className="btn reception-photo">
        Photographier une fiche
      </button>
      <button type="button" className="lien-bouton">
        Choisir des photos
      </button>
    </>
  ) : (
    <button type="button" className="btn-secondaire">
      + Photo
    </button>
  );
}
