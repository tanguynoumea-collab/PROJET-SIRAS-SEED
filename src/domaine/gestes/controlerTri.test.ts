import { describe, expect, it } from 'vitest';
import { classeurV2, listesV2, lotV2, mouvementV2 } from '../../../tests/fabriques/classeurV2';
import type { LotV2, MouvementV2 } from '../modele/typesV2';
import { calculerVue } from '../stock/vueLots';
import { controlerTri } from './controlerTri';
import { MESSAGES_GESTE, type SaisieTri } from './types';

const AUJOURDHUI = 46000;
const saisie = (extra: Partial<SaisieTri> = {}): SaisieTri => ({
  lot: 'EXA-250002',
  masseTexte: '850,5',
  dateSerie: AUJOURDHUI,
  ...extra,
});
const ctx = (lots: LotV2[], mouvements: MouvementV2[] = []) => ({
  vue: calculerVue(classeurV2(lots, mouvements)),
  listes: listesV2(),
  aujourdhui: AUJOURDHUI,
});
const atrier = (extra: Partial<LotV2> = {}) =>
  lotV2(2, { masseTrieeG: null, masseBruteG: 1000, ...extra });
const codes = (r: ReturnType<typeof controlerTri>) => r.problemes.map((p) => p.code);

describe('controlerTri', () => {
  it('lot À trier : écrit masse triée et date de tri, statut prévu Disponible', () => {
    const r = controlerTri(saisie(), ctx([atrier()]));
    expect(r.pret).toBe(true);
    expect(r.ecritures?.completion).toEqual({
      identifiant: 'EXA-250002',
      ligneAttendue: 2,
      attendu: { 'Masse triée (g)': null, 'Date de tri': null, Clôture: null },
      valeurs: {
        'Masse triée (g)': { type: 'nombre', valeur: 850.5 },
        'Date de tri': { type: 'date', serie: AUJOURDHUI },
      },
    });
    expect(r.ecritures?.ajouts).toEqual([]);
    expect(r.statutApres).toBe('Disponible');
  });

  it('lot Masse inconnue : accepté, statut prévu Disponible', () => {
    const r = controlerTri(saisie(), ctx([atrier({ masseBruteG: null })]));
    expect(r.pret).toBe(true);
    expect(r.statutApres).toBe('Disponible');
  });

  it.each(['0', '-3', 'abc', ''])('masse %j refusée', (masseTexte) => {
    const r = controlerTri(saisie({ masseTexte }), ctx([atrier()]));
    expect(codes(r)).toContain('masse_invalide');
    expect(r.pret).toBe(false);
    expect(r.ecritures).toBeNull();
  });

  it('masse supérieure à la brute : avertissement, geste prêt', () => {
    const r = controlerTri(saisie({ masseTexte: '1200' }), ctx([atrier()]));
    expect(r.pret).toBe(true);
    expect(r.problemes.find((p) => p.code === 'masse_superieure_brute')?.gravite).toBe(
      'avertissement',
    );
  });

  it('lot Disponible : deja_trie avec le message du plan de design', () => {
    const r = controlerTri(saisie(), ctx([lotV2(2, { masseTrieeG: 500 })]));
    expect(codes(r)).toContain('deja_trie');
    expect(r.problemes[0]?.message).toBe(
      'Ce lot a déjà une masse triée : corrigez-la par un ajustement',
    );
    expect(r.pret).toBe(false);
  });

  it('lot clôturé sans masse triée : statut_refuse', () => {
    const r = controlerTri(saisie(), ctx([atrier({ cloture: 'Éliminé', dateCloture: 45950 })]));
    expect(codes(r)).toContain('statut_refuse');
    expect(r.pret).toBe(false);
  });

  it('date de tri déjà remplie : conservée, avertissement', () => {
    const r = controlerTri(saisie(), ctx([atrier({ dateTri: 45950 })]));
    expect(r.pret).toBe(true);
    expect(codes(r)).toContain('date_tri_conservee');
    expect(r.ecritures?.completion?.valeurs).not.toHaveProperty('Date de tri');
    expect(r.ecritures?.completion?.attendu).not.toHaveProperty('Date de tri');
  });

  it('dates : absente, future, ancienne, avant réception', () => {
    expect(codes(controlerTri(saisie({ dateSerie: null }), ctx([atrier()])))).toContain(
      'date_absente',
    );
    expect(codes(controlerTri(saisie({ dateSerie: 46001 }), ctx([atrier()])))).toContain(
      'date_future',
    );
    const ancienne = controlerTri(
      saisie({ dateSerie: 40000 }),
      ctx([atrier({ dateReception: 39000 })]),
    );
    expect(ancienne.problemes.find((p) => p.code === 'date_ancienne')?.gravite).toBe(
      'avertissement',
    );
    const avant = controlerTri(
      saisie({ dateSerie: 45000 }),
      ctx([atrier({ dateReception: 45900 })]),
    );
    expect(avant.problemes.find((p) => p.code === 'date_avant_reception')?.gravite).toBe(
      'avertissement',
    );
    expect(avant.pret).toBe(true);
  });

  it('identifiant inconnu ou en double', () => {
    const inconnu = controlerTri(saisie({ lot: 'ZZZ-1' }), ctx([atrier()]));
    expect(codes(inconnu)).toContain('lot_introuvable');
    expect(inconnu.problemes[0]?.message).toBe(MESSAGES_GESTE.lotIntrouvable('ZZZ-1'));
    const doublon = controlerTri(
      saisie(),
      ctx([atrier(), lotV2(3, { identifiant: 'EXA-250002', masseTrieeG: null })]),
    );
    expect(codes(doublon)).toContain('lot_en_double');
  });

  it('statut prévu calculé avec les mouvements « trié » existants', () => {
    const mv = mouvementV2(2, { identifiant: 'EXA-250002', masseG: 100, porteSur: 'trié' });
    const r = controlerTri(saisie({ masseTexte: '50' }), ctx([atrier()], [mv]));
    expect(r.statutApres).toBe('Épuisé');
  });

  it('identifiant tapé en minuscules : retrouvé', () => {
    const r = controlerTri(saisie({ lot: 'exa-250002' }), ctx([atrier()]));
    expect(r.pret).toBe(true);
  });
});
