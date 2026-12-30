// Focus rendu à un message après un enregistrement. Jamais pris à un champ en cours de saisie : la
// fin de la frappe serait perdue, et une masse coupée en pleine frappe reste plausible (FIAB-204).
const CHAMP_ACTIF = 'input:enabled, select:enabled, textarea:enabled';

export function focaliserMessage(cible: HTMLElement | null): void {
  if (document.activeElement?.matches(CHAMP_ACTIF)) return;
  cible?.focus();
}
