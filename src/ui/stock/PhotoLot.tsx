import { useEffect, useState } from 'react';
import { lirePhotoLot } from '../../base/photos';
import { baseStore } from '../../store/baseStore';

type EtatPhoto = { type: 'chargement' } | { type: 'absente' } | { type: 'presente'; id: string };

export function PhotoLot({ numeroLot }: { numeroLot: string }) {
  const db = baseStore((s) => s.db);
  const [etat, setEtat] = useState<EtatPhoto>({ type: 'chargement' });

  useEffect(() => {
    if (db === null) return;
    let annule = false;
    void lirePhotoLot(db, numeroLot).then((photo) => {
      if (annule) return;
      setEtat(photo ? { type: 'presente', id: photo.assetId } : { type: 'absente' });
    });
    return () => {
      annule = true;
    };
  }, [db, numeroLot]);

  if (db === null)
    return <p className="doux">Photo indisponible : la base de l'app n'est pas accessible.</p>;
  if (etat.type === 'chargement') return <p className="doux">Recherche de la photo…</p>;
  if (etat.type === 'absente')
    return <p className="doux">Pas de photo pour ce lot (saisi avant l'app)</p>;
  return (
    <img
      className="photo-lot"
      src={`/_blob/${etat.id}`}
      alt={`Fiche d'origine du lot ${numeroLot}`}
      loading="lazy"
      onError={() => setEtat({ type: 'absente' })}
    />
  );
}
