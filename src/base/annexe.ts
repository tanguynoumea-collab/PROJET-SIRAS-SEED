// Lecture de l'annexe de base livrée avec l'app. Seul fichier qui connaît son URL :
// un repli futur (fichier .js) ne touchera que celui-ci. Toujours relative, jamais « /base/… ».
import { decoderAnnexe } from '../domaine/base/annexe';
import type { AnnexeLue } from './types';

export const CHEMIN_ANNEXE = './base/SIRAS_base.json';

export function creerLecteurAnnexe(
  fetchImpl: typeof fetch,
  baseURI: string,
): () => Promise<AnnexeLue> {
  return async () => {
    const r = await fetchImpl(new URL(CHEMIN_ANNEXE, baseURI).href, { cache: 'no-store' });
    if (!r.ok) return 'absente';
    const type = r.headers.get('content-type') ?? '';
    if (!/json|text\/plain/i.test(type)) return 'absente';
    return decoderAnnexe(await r.text());
  };
}
