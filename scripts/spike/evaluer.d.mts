export function evaluer(resultats: { tests?: Record<string, { statut?: string }> }): {
  abandon: boolean;
  lignes: string[];
};
