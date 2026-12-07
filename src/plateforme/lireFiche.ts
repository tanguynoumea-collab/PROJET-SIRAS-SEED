// Lecture d'une fiche : UN appel sample.json avec tous les bandeaux, jamais de réessai (D-04, D-06).
import type { NomBandeau } from '../domaine/fiche-papier/gabarit';
import { construirePrompt } from '../domaine/fiche-papier/promptLecture';
import { schemaLecture, type ChampsLus } from '../domaine/fiche-papier/schemaLecture';
import type { Plateforme } from './types';

export type NiveauLecture = 'default' | 'complex';

export type ResultatLecture =
  | { type: 'lue'; champs: ChampsLus }
  | {
      type: 'arret';
      raison: 'quota' | 'permanent' | 'session' | 'transitoire';
      code: string;
      message: string;
    }
  | {
      type: 'manuelle';
      raison: 'schema_invalide' | 'image_rejetee' | 'reponse_inexploitable';
      code: string;
      message: string;
    }
  | { type: 'annulee' };

const PERMANENTS = new Set([
  'not_granted',
  'sampling_disabled',
  'not_declared',
  'capability_disabled',
  'capability_removed',
  'images_unavailable',
]);
const INEXPLOITABLES = new Set(['invalid_json', 'refused', 'empty_completion']);

function codeDe(e: unknown): string {
  if (typeof e === 'object' && e !== null && 'code' in e) {
    const c = (e as { code: unknown }).code;
    if (typeof c === 'string') return c;
  }
  return 'inconnu';
}

/** Table de décision des erreurs de sample : chaque code mène à une issue nommée. */
export function decisionErreur(e: unknown): ResultatLecture {
  const code = codeDe(e);
  if (code === 'cancelled') return { type: 'annulee' };
  if (code === 'rate_limited') {
    return {
      type: 'arret',
      raison: 'quota',
      code,
      message: "Claude ne peut plus lire pour l'instant. Saisir à la main ?",
    };
  }
  if (PERMANENTS.has(code)) {
    return {
      type: 'arret',
      raison: 'permanent',
      code,
      message: "La lecture par Claude n'est pas disponible.",
    };
  }
  if (code === 'session_expired') {
    return { type: 'arret', raison: 'session', code, message: "Rouvrez l'app dans Claude" };
  }
  if (code === 'image_rejected') {
    return {
      type: 'manuelle',
      raison: 'image_rejetee',
      code,
      message: 'Photo inutilisable',
    };
  }
  if (INEXPLOITABLES.has(code)) {
    return {
      type: 'manuelle',
      raison: 'reponse_inexploitable',
      code,
      message: "Claude n'a pas donné de réponse exploitable pour cette fiche.",
    };
  }
  return { type: 'arret', raison: 'transitoire', code, message: 'Lecture interrompue' };
}

export async function lireFiche(
  sample: NonNullable<Plateforme['sample']>,
  lecture: { images: Blob[]; noms: NomBandeau[] },
  opts: { niveau: NiveauLecture; signal: AbortSignal },
): Promise<ResultatLecture> {
  try {
    const brut = await sample.json<unknown>(construirePrompt(lecture.noms), {
      images: lecture.images,
      cache: false,
      signal: opts.signal,
      ...(opts.niveau === 'complex' ? { modelTier: 'complex' as const } : {}),
    });
    const analyse = schemaLecture.safeParse(brut);
    const vide = analyse.success && Object.keys(analyse.data.champs).length === 0;
    if (!analyse.success || !analyse.data.fiche_lisible || vide) {
      return {
        type: 'manuelle',
        raison: 'schema_invalide',
        code: 'schema_invalide',
        message: 'Cette photo ne ressemble pas à une fiche lisible.',
      };
    }
    return { type: 'lue', champs: analyse.data.champs };
  } catch (e) {
    return decisionErreur(e);
  }
}
