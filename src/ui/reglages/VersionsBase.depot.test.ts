// Retour à une version gardée sur un dépôt réel (plateforme factice) : de l'écriture au store.
import { beforeAll, describe, expect, it } from 'vitest';
import { miniV2AvecLot, miniV2Signee, octetsMiniV2 } from '../../../tests/fixtures/baseV2';
import { creerDepot } from '../../base/depot';
import type { AnnexeLue } from '../../base/types';
import { lireClasseurV2 } from '../../domaine/xlsx/lectureV2';
import { creerClaudeFactice } from '../../plateforme/factice/creerClaudeFactice';
import { baseStore } from '../../store/baseStore';

let v1: Uint8Array;
let v2: Uint8Array;

// Les « versions » de ce test sont deux classeurs v2 signés : la fixture et la fixture plus un lot.
beforeAll(async () => {
  v1 = await miniV2Signee(octetsMiniV2());
  v2 = await miniV2Signee(await miniV2AvecLot(1));
});

describe('retour à une version gardée, dépôt réel', () => {
  it('la base du store devient la plus ancienne version gardée ; l’ancienne en cours est gardée', async () => {
    const claude = creerClaudeFactice();
    const absente = async (): Promise<AnnexeLue> => 'absente';
    const depot = creerDepot({
      db: (await claude.use('db')) ?? null,
      assets: (await claude.use('assets')) ?? null,
      lireAssetTexte: (id) => claude.lireTexte(id),
      lireAnnexe: absente,
      horloge: () => new Date('2026-12-04T10:00:00Z'),
      idOnglet: 'onglet-A',
      attendre: async () => undefined,
    });
    await depot.enregistrer(v1, { seqCharge: null, origine: 'amorcage' });
    await depot.enregistrer(v2, { seqCharge: 1, origine: 'ecriture' });
    await depot.enregistrer(v1, { seqCharge: 2, origine: 'ecriture' });
    await depot.enregistrer(v2, { seqCharge: 3, origine: 'ecriture' });
    await baseStore.getState().demarrer(depot, null);
    const avant = baseStore.getState().etat;
    if (avant.statut !== 'pret') throw new Error('base non prête');
    const ancienne = avant.base.precedentes[avant.base.precedentes.length - 1]!;
    // seq 2 contient v2 (un lot de plus que la version 1)
    expect(ancienne.seq).toBe(2);
    const lue = await depot.lireVersion(ancienne);
    const r = await baseStore.getState().revenirAVersion(ancienne);
    expect(r.ok).toBe(true);
    const apres = baseStore.getState().etat;
    if (apres.statut !== 'pret') throw new Error('base non prête');
    expect(apres.base.classeurV2?.lots.length).toBe(lue.classeurV2?.lots.length);
    expect(apres.base.classeurV2?.lots.length).toBe((await lireClasseurV2(v2)).lots.length);
    expect(apres.base.classeurV2?.lots.length).toBeGreaterThan(0);
    expect(apres.base.version.origine).toBe('restauration');
    expect(apres.base.precedentes.some((v) => v.seq === avant.base.version.seq)).toBe(true);
  });
});
