// Barre décorative : le texte voisin porte les nombres (D-21).
import './jauge.css';

interface Props {
  rapport: number;
  ton: 'neutre' | 'attention';
}

export function Jauge({ rapport, ton }: Props) {
  const part = Math.min(1, Math.max(0, rapport));
  return (
    <svg aria-hidden="true" className="jauge" width="100%" height="10">
      <rect className="jauge-fond" width="100%" height="10" rx="2" />
      <rect className={`jauge-${ton}`} width={`${part * 100}%`} height="10" rx="2" />
    </svg>
  );
}
