import { useEffect, useRef, useState } from 'react';
import type { MouvementAffiche } from '../../domaine/mouvements/annulation';
import { lotSortieEnAttente, sortiesStore, useSorties } from '../../store/sortiesStore';
import { suiteDeDoubleClic } from '../doubleClic';

/** Raison écrite une seule fois par l'historique, au-dessus des mouvements. */
export const ID_RAISON_ANNULATION = 'raison-annulation';

/**
 * Annulation d'une sortie en deux temps : la confirmation précède toute écriture (D-01).
 * Le mouvement est retenu au premier clic : une relecture peut en mettre un autre à cette ligne
 * sans démonter le bouton, et la confirmation viserait alors ce nouveau mouvement (10.1 D-14).
 */
export function BoutonAnnulerSortie({ mouvement }: { mouvement: MouvementAffiche }) {
  const [aConfirmer, setAConfirmer] = useState<MouvementAffiche | null>(null);
  const boutonAnnuler = useRef<HTMLButtonElement>(null);
  const boutonRevenir = useRef<HTMLButtonElement>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  const retourDemande = useRef(false);
  const enCours = useSorties((s) => s.enregistrementEnCours);
  const permission = sortiesStore.getState().permission();
  const sortieEnAttente = useSorties((s) => lotSortieEnAttente(s) !== null);
  const decritPar = sortieEnAttente ? ID_RAISON_ANNULATION : undefined;
  const occupe = enCours === mouvement.ligne;
  const desactive = occupe || enCours !== null || !permission.permis || sortieEnAttente;
  const raison = !permission.permis ? (permission.raison ?? undefined) : undefined;

  // Le bouton pressé disparaît : le focus passe à « Revenir », puis revient à « Annuler ».
  useEffect(() => {
    if (aConfirmer !== null) {
      boutonRevenir.current?.focus();
      // Sur téléphone, le tableau défile dans sa carte : montrer les deux boutons en entier.
      confirmation.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    } else if (retourDemande.current) {
      retourDemande.current = false;
      boutonAnnuler.current?.focus();
    }
  }, [aConfirmer]);

  if (occupe) {
    return (
      <button type="button" className="btn btn-secondaire" disabled>
        Annulation…
      </button>
    );
  }
  if (aConfirmer === null) {
    return (
      <button
        ref={boutonAnnuler}
        type="button"
        className="btn btn-secondaire"
        disabled={desactive}
        title={raison}
        aria-describedby={decritPar}
        onClick={() => setAConfirmer(mouvement)}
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
        aria-describedby={decritPar}
        onClick={(e) => {
          if (suiteDeDoubleClic(e)) return;
          setAConfirmer(null);
          void sortiesStore.getState().annuler(aConfirmer);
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
          setAConfirmer(null);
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
