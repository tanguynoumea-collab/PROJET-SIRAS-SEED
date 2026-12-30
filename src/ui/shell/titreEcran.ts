// Titre de l'écran : cible du focus quand un bandeau se ferme (D-12).
export const ID_TITRE_ECRAN = 'titre-ecran';

/** Sans défiler : la page ne bouge pas sous l'utilisatrice. */
export function focaliserTitreEcran(): void {
  document.getElementById(ID_TITRE_ECRAN)?.focus({ preventScroll: true });
}
