/** Année et semaine ISO 8601 d'une date UTC. */
export function semaineIso(d: Date): { annee: number; semaine: number } {
  const jourMs = 86_400_000;
  const minuit = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const jour = new Date(minuit).getUTCDay() || 7;
  const jeudi = minuit + (4 - jour) * jourMs;
  const annee = new Date(jeudi).getUTCFullYear();
  const debut = Date.UTC(annee, 0, 1);
  const semaine = Math.ceil(((jeudi - debut) / jourMs + 1) / 7);
  return { annee, semaine };
}
