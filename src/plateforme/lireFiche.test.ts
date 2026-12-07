import { describe, expect, it } from 'vitest';
import { creerClaudeFactice, type ErreurSampleFactice } from './factice/creerClaudeFactice';
import { decisionErreur, lireFiche } from './lireFiche';

const lecture = {
  images: [new Blob(['a']), new Blob(['b']), new Blob(['c']), new Blob(['d'])],
  noms: ['gauche', 'droite', 'qualite', 'page'] as const,
};
const valide = {
  fiche_lisible: true,
  champs: { espece: { brut: 'Santal', valeur: 'Santal', confiance: 'sur' } },
};

async function sampleDe(opts: Parameters<typeof creerClaudeFactice>[0]) {
  const claude = creerClaudeFactice(opts);
  const sample = (await claude.use('sample'))!;
  return { claude, sample };
}
const signal = () => new AbortController().signal;

describe('lireFiche', () => {
  it('lit en un appel, cache false, niveau default sans modelTier', async () => {
    const { claude, sample } = await sampleDe({ reponsesSample: () => valide });
    const r = await lireFiche(
      sample,
      { images: lecture.images, noms: [...lecture.noms] },
      { niveau: 'default', signal: signal() },
    );
    expect(r.type).toBe('lue');
    expect(claude.appelsSample()).toEqual([{ images: 4, cache: false }]);
  });
  it('complex règle modelTier', async () => {
    const { claude, sample } = await sampleDe({ reponsesSample: () => valide });
    await lireFiche(
      sample,
      { images: lecture.images, noms: [...lecture.noms] },
      { niveau: 'complex', signal: signal() },
    );
    expect(claude.appelsSample()[0]!.modelTier).toBe('complex');
  });
  it.each([
    ['rate_limited', 'arret', 'quota'],
    ['not_granted', 'arret', 'permanent'],
    ['session_expired', 'arret', 'session'],
    ['upstream_error', 'arret', 'transitoire'],
    ['image_rejected', 'manuelle', 'image_rejetee'],
    ['invalid_json', 'manuelle', 'reponse_inexploitable'],
    ['refused', 'manuelle', 'reponse_inexploitable'],
  ] as [ErreurSampleFactice, string, string][])(
    '%s -> %s/%s sans réessai',
    async (code, type, raison) => {
      const { claude, sample } = await sampleDe({
        erreurs: { sample: code },
        reponsesSample: () => valide,
      });
      const r = await lireFiche(
        sample,
        { images: lecture.images, noms: [...lecture.noms] },
        { niveau: 'default', signal: signal() },
      );
      expect(r).toMatchObject({ type, raison });
      expect(claude.appelsSample()).toHaveLength(1);
    },
  );
  it('message de quota', () => {
    expect(decisionErreur({ code: 'rate_limited' })).toMatchObject({
      message: "Claude ne peut plus lire pour l'instant. Saisir à la main ?",
    });
  });
  it.each([
    'sampling_disabled',
    'not_declared',
    'capability_disabled',
    'capability_removed',
    'images_unavailable',
  ])('%s permanent', (c) => {
    expect(decisionErreur({ code: c })).toMatchObject({ type: 'arret', raison: 'permanent' });
  });
  it.each(['prompt_too_large', 'invalid_request', 'transform_error', 'queue_overflow', 'zzz'])(
    '%s transitoire',
    (c) => {
      expect(decisionErreur({ code: c })).toMatchObject({
        raison: 'transitoire',
        message: 'Lecture interrompue',
      });
    },
  );
  it('erreur sans code : transitoire', () => {
    expect(decisionErreur(new Error('x'))).toMatchObject({ raison: 'transitoire' });
  });
  it('réponse hors schéma, illisible ou vide : saisie manuelle', async () => {
    for (const rep of [
      { n: 1 },
      { fiche_lisible: false, champs: {} },
      { fiche_lisible: true, champs: {} },
    ]) {
      const { sample } = await sampleDe({ reponsesSample: () => rep });
      const r = await lireFiche(
        sample,
        { images: lecture.images, noms: [...lecture.noms] },
        { niveau: 'default', signal: signal() },
      );
      expect(r).toMatchObject({ type: 'manuelle', raison: 'schema_invalide' });
    }
  });
  it('annulation', async () => {
    const { sample } = await sampleDe({ delaiSampleMs: 1000, reponsesSample: () => valide });
    const ctl = new AbortController();
    const p = lireFiche(
      sample,
      { images: lecture.images, noms: [...lecture.noms] },
      { niveau: 'default', signal: ctl.signal },
    );
    ctl.abort();
    expect(await p).toEqual({ type: 'annulee' });
  });
});
