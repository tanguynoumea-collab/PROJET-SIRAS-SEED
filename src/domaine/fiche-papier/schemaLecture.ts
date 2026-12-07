// Validation du retour de sample.json (rien n'est validé à l'exécution par la plateforme).
import { z } from 'zod';
import { NOMS_CHAMPS_PAPIER, type NomChampPapier } from './gabarit';

export const CONFIANCES = ['sur', 'a_verifier', 'illisible'] as const;
export type Confiance = (typeof CONFIANCES)[number];

export interface ChampLu {
  brut: string | null;
  valeur: string | null;
  confiance: Confiance;
}

export type ChampsLus = Partial<Record<NomChampPapier, ChampLu>>;

const champBrut = z.object({
  brut: z.string().nullable(),
  valeur: z.string().nullable(),
  confiance: z.enum(CONFIANCES).catch('a_verifier'),
});

/** Règle D-06 appliquée par le code : un champ illisible ou vide n'a jamais de valeur. */
const champ = champBrut.transform((c): ChampLu => {
  const vide = (c.brut ?? '').trim() === '' && (c.valeur ?? '').trim() === '';
  if (c.confiance === 'illisible' || vide) {
    return { brut: c.brut, valeur: null, confiance: 'illisible' };
  }
  return c;
});

export const schemaLecture = z.object({
  fiche_lisible: z.boolean(),
  champs: z.object(
    Object.fromEntries(NOMS_CHAMPS_PAPIER.map((n) => [n, champ.optional()])) as Record<
      NomChampPapier,
      z.ZodOptional<typeof champ>
    >,
  ),
});

export type LectureFiche = z.output<typeof schemaLecture>;
