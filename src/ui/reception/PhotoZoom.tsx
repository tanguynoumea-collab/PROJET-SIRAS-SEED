// Photo de la fiche, zoomable (boutons, molette avec Ctrl, pincement) et cadrée sur une zone relative du gabarit.
import { useRef, useState } from 'react';
import type { PointerEvent, WheelEvent } from 'react';
import type { Rect } from '../../domaine/fiche-papier/gabarit';
import './validation.css';

const MARGE = 0.04;
const ZOOM_MAX = 8;
const PAS = 1.4;

interface Props {
  src: string | null;
  cadre: Rect | null;
  alt: string;
}

const bornes = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

/** Échelle et centre (relatifs à la page) qui montrent la zone avec 4 % de marge. */
export function calculerCadrage(cadre: Rect | null): { echelle: number; cx: number; cy: number } {
  if (cadre === null) return { echelle: 1, cx: 0.5, cy: 0.5 };
  const x0 = bornes(cadre.x0 - MARGE, 0, 1);
  const x1 = bornes(cadre.x1 + MARGE, 0, 1);
  const y0 = bornes(cadre.y0 - MARGE, 0, 1);
  const y1 = bornes(cadre.y1 + MARGE, 0, 1);
  const echelle = bornes(Math.min(1 / (x1 - x0), 1 / (y1 - y0)), 1, ZOOM_MAX);
  return { echelle, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

export function PhotoZoom({ src, cadre, alt }: Props) {
  const [facteur, setFacteur] = useState(1);
  const [cadreVu, setCadreVu] = useState<Rect | null>(cadre);
  const [erreur, setErreur] = useState(false);
  const pointeurs = useRef(new Map<number, { x: number; y: number }>());
  const distance = useRef<number | null>(null);

  // Un nouveau cadre remet le zoom manuel à zéro (ajustement d'état pendant le rendu).
  if (cadre !== cadreVu) {
    setCadreVu(cadre);
    setFacteur(1);
  }

  if (src === null || erreur) {
    return <p className="photo-indisponible">Photo indisponible</p>;
  }

  const { echelle: base, cx, cy } = calculerCadrage(cadre);
  const echelle = bornes(base * facteur, 1, ZOOM_MAX);
  const tx = (0.5 - cx * echelle) * 100;
  const ty = (0.5 - cy * echelle) * 100;
  const transform = `translate(${tx.toFixed(2)}%, ${ty.toFixed(2)}%) scale(${echelle.toFixed(3)})`;

  const zoomer = (f: number): void => setFacteur((v) => bornes(v * f, 0.1, ZOOM_MAX));

  const surMolette = (e: WheelEvent): void => {
    if (!e.ctrlKey) return;
    zoomer(e.deltaY < 0 ? PAS : 1 / PAS);
  };
  const surPointeurBas = (e: PointerEvent): void => {
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const surPointeurMouvement = (e: PointerEvent): void => {
    const m = pointeurs.current;
    if (!m.has(e.pointerId)) return;
    m.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (m.size !== 2) return;
    const [a, b] = [...m.values()] as [{ x: number; y: number }, { x: number; y: number }];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (distance.current !== null && distance.current > 0) zoomer(d / distance.current);
    distance.current = d;
  };
  const surPointeurHaut = (e: PointerEvent): void => {
    pointeurs.current.delete(e.pointerId);
    distance.current = null;
  };

  return (
    <div className="photo-zoom">
      <div
        className="photo-zoom-cadre"
        onWheel={surMolette}
        onPointerDown={surPointeurBas}
        onPointerMove={surPointeurMouvement}
        onPointerUp={surPointeurHaut}
        onPointerCancel={surPointeurHaut}
      >
        <img
          className="photo-zoom-image"
          src={src}
          alt={alt}
          style={{ transform, transformOrigin: '0 0' }}
          onError={() => setErreur(true)}
          draggable={false}
        />
      </div>
      <div className="photo-zoom-boutons">
        <button type="button" className="btn-secondaire" onClick={() => zoomer(PAS)}>
          Zoom +
        </button>
        <button type="button" className="btn-secondaire" onClick={() => zoomer(1 / PAS)}>
          Zoom −
        </button>
        <button type="button" className="btn-secondaire" onClick={() => setFacteur(1 / base)}>
          Toute la fiche
        </button>
      </div>
    </div>
  );
}
