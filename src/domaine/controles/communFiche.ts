// Aides partagées par les contrôles de fiche (réception v2).
import type { ChampListe, Probleme } from './types';

export const NOMS_LISTE: Record<ChampListe, string> = {
  espece: "l'espèce",
  lieu: 'le lieu de collecte',
  client: 'le client',
  collecteur: 'le collecteur',
  commune: 'la commune',
  site: 'le site',
  lieuStockage: 'le lieu de stockage',
};

/** Taux de germination en fraction : « 85 % » et « 85 » valent 0,85 ; « 0,8 » sans % est à vérifier. */
export function analyserTaux(brut: string): { fraction: number | null; problemes: Probleme[] } {
  const t = brut.replace(/[\s\u00a0\u202f]/g, '');
  const avecPourcent = t.endsWith('%');
  const nombre = (avecPourcent ? t.slice(0, -1) : t).replace(',', '.');
  const champ = 'tauxGermination' as const;
  if (!/^[0-9]+(\.[0-9]+)?$/.test(nombre)) {
    return {
      fraction: null,
      problemes: [
        {
          champ,
          gravite: 'erreur',
          code: 'taux_illisible',
          message: `Le taux de germination « ${brut.trim()} » n'est pas lisible.`,
        },
      ],
    };
  }
  const n = Number(nombre);
  if (n > 100) {
    return {
      fraction: null,
      problemes: [
        {
          champ,
          gravite: 'erreur',
          code: 'taux_invalide',
          message: `Le taux de germination « ${brut.trim()} » dépasse 100 %.`,
        },
      ],
    };
  }
  if (!avecPourcent && n <= 1) {
    return {
      fraction: n,
      problemes: [
        {
          champ,
          gravite: 'avertissement',
          code: 'a_verifier',
          message: `Le taux « ${brut.trim()} » sans signe % est lu ${String(n).replace('.', ',')} (fraction) : à vérifier.`,
        },
      ],
    };
  }
  return { fraction: Number((n / 100).toFixed(4)), problemes: [] };
}
