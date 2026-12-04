import type { NomCapacite, StatutCapacite } from '../../plateforme/types';

export const LIBELLES: Record<NomCapacite, string> = {
  sample: 'Lecture des fiches par Claude',
  assets: 'Stockage du classeur et des photos',
  db: "Base de l'app (version courante, file des fiches)",
  downloads: "Téléchargement de l'Excel",
};

export const LIBELLES_STATUT: Record<StatutCapacite, string> = {
  disponible: 'Disponible',
  absente: 'Absente',
  refusee: 'Refusée',
  indisponible: "Indisponible pour l'instant",
};

// Message affiché quand la capacité manque (jamais l'état le plus permissif).
export const MESSAGES_MANQUE: Record<NomCapacite, string> = {
  sample:
    'Claude ne peut pas lire les photos dans cette vue. La saisie à la main restera possible.',
  assets: "Le classeur ne peut pas être enregistré dans l'app : aucune saisie ne sera enregistrée.",
  db: "La base de l'app est injoignable : aucune saisie ne sera enregistrée.",
  downloads: "Le téléchargement de l'Excel n'est pas possible dans cette vue.",
};
