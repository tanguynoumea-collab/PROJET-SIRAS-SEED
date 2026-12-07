// Ajout de photos : appareil photo (une photo), fichiers (plusieurs) ou glisser-déposer (bureau).
// Aucun plafond ici : la file peut contenir plus de fiches qu'un clic n'en lit (D-05).
import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { receptionStore, useReception } from '../../store/receptionStore';

const FORMATS = 'image/jpeg,image/png,image/webp';

export function AjoutPhotos({ variante }: { variante: 'principal' | 'compact' }) {
  const permission = useReception((s) => s.disponibilites.ajoutPhoto);
  const [occupe, setOccupe] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [refus, setRefus] = useState<readonly { nom: string; message: string }[]>([]);
  const champCapture = useRef<HTMLInputElement>(null);
  const champFichiers = useRef<HTMLInputElement>(null);
  const bloque = !permission.permis || occupe;

  const ajouter = async (fichiers: File[]): Promise<void> => {
    if (fichiers.length === 0 || bloque) return;
    setOccupe(true);
    setRefus([]);
    try {
      const resultat = await receptionStore.getState().ajouterPhotos(fichiers);
      setRefus(resultat.refus);
    } catch (e) {
      setRefus([
        {
          nom: '',
          message: e instanceof Error ? e.message : 'Les photos n’ont pas pu être ajoutées.',
        },
      ]);
    } finally {
      setOccupe(false);
    }
  };

  const surChoix = (e: ChangeEvent<HTMLInputElement>): void => {
    const champ = e.currentTarget;
    const fichiers = Array.from(champ.files ?? []);
    // Vidé tout de suite : la même photo peut être reprise.
    champ.value = '';
    void ajouter(fichiers);
  };

  const surDepot = (e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setSurvol(false);
    void ajouter(Array.from(e.dataTransfer.files));
  };

  const champs = (
    <>
      <input
        ref={champCapture}
        data-testid="champ-capture"
        type="file"
        accept={FORMATS}
        capture="environment"
        hidden
        disabled={bloque}
        onChange={surChoix}
      />
      <input
        ref={champFichiers}
        data-testid="champ-fichiers"
        type="file"
        accept={FORMATS}
        multiple
        hidden
        disabled={bloque}
        onChange={surChoix}
      />
    </>
  );

  return (
    <div
      className={
        survol ? 'reception-zone-depot reception-zone-depot-active' : 'reception-zone-depot'
      }
      onDragOver={(e) => {
        e.preventDefault();
        if (!bloque) setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={surDepot}
      aria-busy={occupe ? true : undefined}
    >
      {champs}
      {variante === 'principal' ? (
        <div className="ajout-photos">
          <button
            type="button"
            className="btn reception-photo"
            disabled={bloque}
            aria-describedby={permission.permis ? undefined : 'raison-ajout'}
            onClick={() => champCapture.current?.click()}
          >
            Photographier une fiche
          </button>
          <button
            type="button"
            className="lien-bouton"
            disabled={bloque}
            aria-describedby={permission.permis ? undefined : 'raison-ajout'}
            onClick={() => champFichiers.current?.click()}
          >
            Choisir des photos
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn-secondaire"
          disabled={bloque}
          aria-describedby={permission.permis ? undefined : 'raison-ajout'}
          onClick={() => champFichiers.current?.click()}
        >
          + Photo
        </button>
      )}
      {occupe ? (
        <p className="doux" role="status">
          Préparation des photos…
        </p>
      ) : null}
      {!permission.permis ? (
        <p id="raison-ajout" className="doux">
          {permission.raison}
        </p>
      ) : null}
      <div aria-live="polite" className="ajout-refus">
        {refus.map((r, i) => (
          <p key={i} className="reception-erreur">
            {r.nom !== '' ? `${r.nom} : ` : ''}
            {r.message}
          </p>
        ))}
      </div>
    </div>
  );
}
