// Dessin décoratif : le texte qui l'entoure porte les nombres. La forme dit l'état, une seule teinte.
import { CONTOUR, disposerSachets, HAUTEUR, LARGEUR, RAYON, type Sachet } from './planche';
import './planche.css';

interface Props {
  disponibles: number;
  aTrier: number;
  masseInconnue: number;
}

function SachetDessine({ x, y, etat }: Sachet) {
  if (etat === 'plein') {
    return (
      <rect className="sachet-plein" x={x} y={y} width={LARGEUR} height={HAUTEUR} rx={RAYON} />
    );
  }
  return (
    <>
      {/* Contour tracé à l'intérieur du sachet. */}
      <rect
        className="sachet-contour"
        x={x + CONTOUR / 2}
        y={y + CONTOUR / 2}
        width={LARGEUR - CONTOUR}
        height={HAUTEUR - CONTOUR}
        rx={RAYON}
      />
      {etat === 'moitie' && (
        <rect
          className="sachet-plein"
          x={x}
          y={y + HAUTEUR / 2}
          width={LARGEUR}
          height={HAUTEUR / 2}
        />
      )}
    </>
  );
}

export function PlancheSachets({ disponibles, aTrier, masseInconnue }: Props) {
  const { sachets, largeur, hauteur } = disposerSachets(disponibles, aTrier, masseInconnue);
  return (
    <svg
      className="planche-sachets"
      width={largeur}
      height={hauteur}
      viewBox={`0 0 ${largeur} ${hauteur}`}
      aria-hidden="true"
      focusable="false"
    >
      {sachets.map((s, i) => (
        <SachetDessine key={i} {...s} />
      ))}
    </svg>
  );
}

export function LegendeSachets() {
  return (
    <p className="legende-sachets">
      <span>
        <PlancheSachets disponibles={1} aTrier={0} masseInconnue={0} /> Disponible
      </span>
      <span>
        <PlancheSachets disponibles={0} aTrier={1} masseInconnue={0} /> À trier
      </span>
      <span>
        <PlancheSachets disponibles={0} aTrier={0} masseInconnue={1} /> Masse inconnue
      </span>
      <span>1 sachet = 1 lot</span>
    </p>
  );
}
