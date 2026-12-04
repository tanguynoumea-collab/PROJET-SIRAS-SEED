/** NFD, sans diacritiques, minuscules, apostrophe droite, espaces simples. Règle unique de la recherche et des remarques. */
export function normaliserTexte(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2019\u2018\u02bc]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
