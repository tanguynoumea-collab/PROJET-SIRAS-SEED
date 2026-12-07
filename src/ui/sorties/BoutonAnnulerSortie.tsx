import { useState } from 'react';
import { sortiesStore, useSorties } from '../../store/sortiesStore';

/** Annulation d'une sortie en deux temps : la confirmation précède toute écriture (D-01). */
export function BoutonAnnulerSortie({ ligneSortie }: { ligneSortie: number }) {
  const [confirmer, setConfirmer] = useState(false);
  const enCours = useSorties((s) => s.enregistrementEnCours);
  const permission = sortiesStore.getState().permission();
  const occupe = enCours === ligneSortie;
  const desactive = occupe || enCours !== null || !permission.permis;
  const raison = !permission.permis ? (permission.raison ?? undefined) : undefined;

  if (occupe) {
    return (
      <button type="button" className="btn btn-secondaire" disabled>
        Annulation…
      </button>
    );
  }
  if (!confirmer) {
    return (
      <button
        type="button"
        className="btn btn-secondaire"
        disabled={desactive}
        title={raison}
        onClick={() => setConfirmer(true)}
      >
        Annuler cette sortie
      </button>
    );
  }
  return (
    <div className="sortie-confirmation">
      <button
        type="button"
        className="btn"
        disabled={desactive}
        title={raison}
        onClick={() => {
          setConfirmer(false);
          void sortiesStore.getState().annuler(ligneSortie);
        }}
      >
        Confirmer l'annulation
      </button>
      <button type="button" className="btn btn-secondaire" onClick={() => setConfirmer(false)}>
        Garder
      </button>
      <p className="doux">Une ligne qui remet ce poids au stock sera ajoutée.</p>
    </div>
  );
}
