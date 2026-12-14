import { useEffect, useState } from 'react';
import { lirePhotoLot } from '../../base/photos';
import { baseStore } from '../../store/baseStore';

type EtatPhoto =
  | { type: 'chargement' }
  | { type: 'absente' }
  | { type: 'indisponible' }
  | { type: 'presente'; id: string };

export function PhotoLot({ cle }: { cle: string }) {
  const db = baseStore((s) => s.db);
  const [etat, setEtat] = useState<EtatPhoto>({ type: 'chargement' });
  const [tentative, setTentative] = useState(0);

  useEffect(() => {
    if (db === null) return;
    let annule = false;
    lirePhotoLot(db, cle)
      .then((photo) => {
        if (annule) return;
        setEtat(photo ? { type: 'presente', id: photo.assetId } : { type: 'absente' });
      })
      .catch(() => {
        if (!annule) setEtat({ type: 'indisponible' });
      });
    return () => {
      annule = true;
    };
  }, [db, cle, tentative]);

  if (db === null)
    return <p className="doux">Photo indisponible : la base de l'app n'est pas accessible.</p>;
  if (etat.type === 'chargement') return <p className="doux">Recherche de la photo…</p>;
  if (etat.type === 'absente')
    return <p className="doux">Pas de photo pour ce lot (saisi avant l'app)</p>;
  if (etat.type === 'indisponible')
    return (
      <p className="doux">
        Photo indisponible pour le moment.{' '}
        <button
          type="button"
          className="btn btn-secondaire"
          onClick={() => {
            setEtat({ type: 'chargement' });
            setTentative((n) => n + 1);
          }}
        >
          Réessayer
        </button>
      </p>
    );
  return (
    <img
      className="photo-lot"
      src={`/_blob/${etat.id}`}
      alt={`Fiche d'origine du lot ${cle}`}
      loading="lazy"
      onError={() => setEtat({ type: 'indisponible' })}
    />
  );
}
