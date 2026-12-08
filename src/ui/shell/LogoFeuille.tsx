import { useId } from 'react';

/**
 * Logo officiel SIRAS : feuille verte en dégradé, nervure blanche courbe.
 * Référence visuelle : docs/design/marque/logo-feuille-reference.png.
 * Décoratif (le nom « SIRAS » reste affiché à côté) ; couleurs par variables de tokens.css.
 */
export function LogoFeuille() {
  const brut = useId();
  // useId peut produire « : », « « » ou « » » : on les retire pour un url(#…) sûr.
  const id = `logo-feuille-${brut.replace(/[^A-Za-z0-9_-]/g, '')}`;

  return (
    <svg
      className="marque-logo"
      viewBox="0 0 32 28"
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={id} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--logo-feuille-clair)' }} />
          <stop offset="1" style={{ stopColor: 'var(--logo-feuille)' }} />
        </linearGradient>
      </defs>
      <path d="M4 25 C1.5 13 12 2.5 30 2 C30.5 17 20 27 4 25 Z" style={{ fill: `url(#${id})` }} />
      <path
        d="M4.6 24.4 L2 27"
        style={{
          fill: 'none',
          stroke: 'var(--logo-feuille)',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
        }}
      />
      <path
        d="M5 24 Q13 13 27.5 4.5"
        style={{
          fill: 'none',
          stroke: 'var(--logo-nervure)',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }}
      />
    </svg>
  );
}
