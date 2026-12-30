import { useEffect, useRef, useState } from 'react';
import { sortiesStore, useSorties } from '../../store/sortiesStore';
import { suiteDeDoubleClic } from '../doubleClic';

/**
 * Annulation d'une sortie en deux temps : la confirmation précède toute écriture (D-01).
 * `ligneSortie` : ancien nom de la prop, gardé le temps que la fiche du lot (06-07) quitte le format 1.
 */
export function BoutonAnnulerSortie({
  ligneMouvement,
  ligneSortie,
}: {
  ligneMouvement?: number;
  ligneSortie?: number;
}) {
  const ligne = ligneMouvement ?? ligneSortie ?? -1;
  const [confirmer, setConfirmer] = useState(false);
  const boutonAnnuler = useRef<HTMLButtonElement>(null);
  const boutonRevenir = useRef<HTMLButtonElement>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  const retourDemande = useRef(false);
  const enCours = useSorties((s) => s.enregistrementEnCours);
  const permission = sortiesStore.getState().permission();
  const occupe = enCours === ligne;
  const desactive = occupe || enCours !== null || !permission.permis;
  const raison = !permission.permis ? (permission.raison ?? undefined) : undefined;

  // Le bouton pressé disparaît : le focus passe à « Revenir », puis revient à « Annuler ».
  useEffect(() => {
    if (confirmer) {
      boutonRevenir.current?.focus();
      // Sur téléphone, le tableau défile dans sa carte : montrer les deux boutons en entier.
      confirmation.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    } else if (retourDemande.current) {
      retourDemande.current = false;
      boutonAnnuler.current?.focus();
    }
  }, [confirmer]);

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
        ref={boutonAnnuler}
        type="button"
        className="btn btn-secondaire"
        disabled={desactive}
        title={raison}
        onClick={() => setConfirmer(true)}
      >
        Annuler
      </button>
    );
  }
  return (
    <div ref={confirmation} className="sortie-confirmation">
      <button
        type="button"
        className="btn"
        disabled={desactive}
        title={raison}
        onClick={(e) => {
          if (suiteDeDoubleClic(e)) return;
          setConfirmer(false);
          void sortiesStore.getState().annuler(ligne);
        }}
      >
        Confirmer l'annulation
      </button>
      <button
        ref={boutonRevenir}
        type="button"
        className="btn btn-secondaire"
        onClick={() => {
          retourDemande.current = true;
          setConfirmer(false);
        }}
      >
        Revenir
      </button>
      <p className="doux">
        Annuler ce mouvement ? Une ligne qui remet cette masse au stock sera ajoutée.
      </p>
    </div>
  );
}
