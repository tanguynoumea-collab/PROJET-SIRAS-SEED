import { describe, expect, it } from 'vitest';
import { classeurV2, listesV2, lotV2 } from '../../../tests/fabriques/classeurV2';
import type { LotV2 } from '../modele/typesV2';
import { calculerVue } from '../stock/vueLots';
import { controlerAnnulationCloture } from './controlerAnnulationCloture';
import { MESSAGES_GESTE, type SaisieAnnulationCloture } from './types';

const AUJOURDHUI = 46020;
const saisie = (extra: Partial<SaisieAnnulationCloture> = {}): SaisieAnnulationCloture => ({
  lot: 'EXA-250002',
  dateSerie: 46010,
  ...extra,
});
const ctx = (lots: LotV2[]) => ({
  vue: calculerVue(classeurV2(lots)),
  listes: listesV2(),
  aujourdhui: AUJOURDHUI,
});
const eliminé = (extra: Partial<LotV2> = {}) =>
  lotV2(2, { cloture: 'Éliminé', motifCloture: 'Autre', dateCloture: 46000, ...extra });
const codes = (r: ReturnType<typeof controlerAnnulationCloture>) => r.problemes.map((p) => p.code);

describe('controlerAnnulationCloture', () => {
  it("n'écrit que la date dans Clôture annulée", () => {
    const r = controlerAnnulationCloture(saisie(), ctx([eliminé()]));
    expect(r.pret).toBe(true);
    expect(Object.keys(r.ecritures?.completion?.valeurs ?? {})).toEqual(['Clôture annulée']);
    expect(r.ecritures?.completion).toEqual({
      identifiant: 'EXA-250002',
      ligneAttendue: 2,
      attendu: { Clôture: 'rempli', 'Clôture annulée': null },
      valeurs: { 'Clôture annulée': { type: 'date', serie: 46010 } },
    });
    expect(r.ecritures?.ajouts).toEqual([]);
    expect(r.statutApres).toBe('Disponible');
  });

  it('avertit que les mouvements de clôture restent (sauf Épuisé historique)', () => {
    for (const cloture of ['Éliminé', 'Fusionné', 'Introuvable']) {
      const r = controlerAnnulationCloture(saisie(), ctx([eliminé({ cloture })]));
      const p = r.problemes.find((x) => x.code === 'mouvements_conserves');
      expect(p?.gravite).toBe('avertissement');
      expect(p?.message).toBe(MESSAGES_GESTE.mouvementsConserves);
      expect(r.pret).toBe(true);
    }
    const historique = controlerAnnulationCloture(
      saisie(),
      ctx([eliminé({ cloture: 'Épuisé (historique)' })]),
    );
    expect(codes(historique)).not.toContain('mouvements_conserves');
  });

  it('lot non clôturé : non_cloture', () => {
    const r = controlerAnnulationCloture(saisie(), ctx([lotV2(2)]));
    expect(codes(r)).toContain('non_cloture');
    expect(r.problemes[0]?.message).toBe("Ce lot n'est pas clôturé.");
    expect(r.pret).toBe(false);
    expect(r.ecritures).toBeNull();
  });

  it("clôture déjà annulée : deja_annulee, plus rien ne se fait depuis l'app", () => {
    const r = controlerAnnulationCloture(saisie(), ctx([eliminé({ clotureAnnulee: 46005 })]));
    expect(codes(r)).toContain('deja_annulee');
    expect(r.problemes[0]?.message).toBe('Cette clôture est déjà annulée.');
    expect(r.pret).toBe(false);
  });

  it('date future : erreur ; avant la clôture : avertissement', () => {
    expect(
      codes(controlerAnnulationCloture(saisie({ dateSerie: 46021 }), ctx([eliminé()]))),
    ).toContain('date_future');
    expect(
      codes(controlerAnnulationCloture(saisie({ dateSerie: null }), ctx([eliminé()]))),
    ).toContain('date_absente');
    const avant = controlerAnnulationCloture(saisie({ dateSerie: 45990 }), ctx([eliminé()]));
    expect(avant.problemes.find((p) => p.code === 'date_avant_cloture')).toMatchObject({
      gravite: 'avertissement',
      message: 'Cette date est avant la clôture du lot.',
    });
    expect(avant.pret).toBe(true);
  });

  it('statut prévu sans la clôture : À trier si la masse triée est vide', () => {
    const r = controlerAnnulationCloture(
      saisie(),
      ctx([eliminé({ masseTrieeG: null, masseBruteG: 1000 })]),
    );
    expect(r.statutApres).toBe('À trier');
  });

  it('lot introuvable', () => {
    expect(codes(controlerAnnulationCloture(saisie({ lot: 'ZZZ-1' }), ctx([eliminé()])))).toContain(
      'lot_introuvable',
    );
  });
});
