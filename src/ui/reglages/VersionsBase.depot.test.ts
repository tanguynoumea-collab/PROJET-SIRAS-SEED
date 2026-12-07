// Retour à une version gardée sur un dépôt réel (plateforme factice) : de l'écriture au store.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../../tests/fixtures/chemins';
import { creerDepot } from '../../base/depot';
import type { AnnexeLue } from '../../base/types';
import type { ValeurCellule } from '../../domaine/modele/types';
import { ajouterLigne } from '../../domaine/xlsx/ajouterLigne';
import { lireClasseur } from '../../domaine/xlsx/lecture';
import { creerClaudeFactice } from '../../plateforme/factice/creerClaudeFactice';
import { baseStore } from '../../store/baseStore';

let v1: Uint8Array;
let v2: Uint8Array;

beforeAll(async () => {
  v1 = new Uint8Array(readFileSync(CHEMIN_MINI));
  const classeur = await lireClasseur(v1);
  const valeurs: Record<string, ValeurCellule> = {
    'Numéro de lot': { type: 'texte', valeur: '265304' },
    Espèce: { type: 'texte', valeur: classeur.listes.especes[0]?.nomLatin ?? '' },
    'Date de réception': { type: 'date', serie: 46360 },
    'Masse brute (g)': { type: 'nombre', valeur: 1250 },
    'Masse triée (g)': { type: 'nombre', valeur: 177.11 },
  };
  v2 = (await ajouterLigne(v1, 'TabStock', valeurs)).bytes;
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
    // seq 2 contient v2 (un lot de plus que v1)
    expect(ancienne.seq).toBe(2);
    const lue = await depot.lireVersion(ancienne);
    const r = await baseStore.getState().revenirAVersion(ancienne);
    expect(r.ok).toBe(true);
    const apres = baseStore.getState().etat;
    if (apres.statut !== 'pret') throw new Error('base non prête');
    expect(apres.base.classeur.lots.length).toBe(lue.classeur.lots.length);
    expect(apres.base.classeur.lots.length).toBe((await lireClasseur(v2)).lots.length);
    expect(apres.base.version.origine).toBe('restauration');
    expect(apres.base.precedentes.some((v) => v.seq === avant.base.version.seq)).toBe(true);
  });
});
