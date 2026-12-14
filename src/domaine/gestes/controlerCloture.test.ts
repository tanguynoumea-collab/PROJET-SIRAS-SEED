import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { classeurV2, listesV2, lotV2, mouvementV2 } from '../../../tests/fabriques/classeurV2';
import type { LotV2, MouvementV2 } from '../modele/typesV2';
import { calculerVue } from '../stock/vueLots';
import { controlerCloture, cloturesPossibles, fusionPossible } from './controlerCloture';
import { MESSAGES_GESTE, type SaisieCloture } from './types';

const AUJOURDHUI = 46000;
const saisie = (extra: Partial<SaisieCloture> = {}): SaisieCloture => ({
  lot: 'EXA-250002',
  cloture: 'Éliminé',
  motif: 'Graines parasitées',
  destination: '',
  dateSerie: AUJOURDHUI,
  ...extra,
});
const ctx = (lots: LotV2[], mouvements: MouvementV2[] = []) => ({
  vue: calculerVue(classeurV2(lots, mouvements)),
  listes: listesV2(),
  aujourdhui: AUJOURDHUI,
});
const codes = (r: ReturnType<typeof controlerCloture>) => r.problemes.map((p) => p.code);
// Lot ligne 2 avec 342,125 g restants (masse triée 500, un mouvement de 157,875)
const avecRestant = (extra: Partial<LotV2> = {}) => lotV2(2, { masseTrieeG: 500, ...extra });
const mvRestant = [mouvementV2(2, { identifiant: 'EXA-250002', masseG: 157.875 })];
const destDispo = (ligne = 3, extra: Partial<LotV2> = {}) => lotV2(ligne, extra);

describe('controlerCloture : éliminé', () => {
  it('écrit la clôture, le motif, la date et le mouvement du restant exact', () => {
    const r = controlerCloture(saisie(), ctx([avecRestant()], mvRestant));
    expect(r.pret).toBe(true);
    expect(r.ecritures?.completion).toEqual({
      identifiant: 'EXA-250002',
      ligneAttendue: 2,
      attendu: {
        Clôture: null,
        'Clôture annulée': null,
        'Motif de clôture': null,
        'Date de clôture': null,
        'Masse triée (g)': 'rempli',
      },
      valeurs: {
        Clôture: { type: 'texte', valeur: 'Éliminé' },
        'Motif de clôture': { type: 'texte', valeur: 'Graines parasitées' },
        'Date de clôture': { type: 'date', serie: AUJOURDHUI },
      },
    });
    expect(r.ecritures?.ajouts).toEqual([
      {
        table: 'TabMouvements',
        valeurs: {
          Identifiant: { type: 'texte', valeur: 'EXA-250002' },
          Date: { type: 'date', serie: AUJOURDHUI },
          'Type de mouvement': { type: 'texte', valeur: 'élimination' },
          'Porte sur': { type: 'texte', valeur: 'trié' },
          'Masse (g)': { type: 'nombre', valeur: 342.125 },
          Remarques: { type: 'texte', valeur: 'Graines parasitées' },
        },
      },
    ]);
    expect(r.recapitulatif).toBe(MESSAGES_GESTE.recapElimination('342,125'));
    expect(r.recapitulatif).toContain('342,125 g restants partiront avec la clôture');
    expect(r.statutApres).toBe('Éliminé');
  });

  it('motif absent ou hors liste : motif_absent', () => {
    for (const motif of ['', 'Au hasard']) {
      const r = controlerCloture(saisie({ motif }), ctx([avecRestant()], mvRestant));
      expect(codes(r)).toContain('motif_absent');
      expect(r.pret).toBe(false);
    }
  });
});

describe('controlerCloture : introuvable', () => {
  it("restant 50 : mouvement « ajustement d'inventaire » avec la remarque introuvable", () => {
    const mv = [mouvementV2(2, { identifiant: 'EXA-250002', masseG: 450 })];
    const r = controlerCloture(
      saisie({ cloture: 'Introuvable', motif: '' }),
      ctx([avecRestant()], mv),
    );
    expect(r.pret).toBe(true);
    expect(r.ecritures?.completion?.valeurs).not.toHaveProperty('Motif de clôture');
    expect(r.ecritures?.ajouts).toHaveLength(1);
    expect(r.ecritures?.ajouts[0]?.valeurs).toMatchObject({
      'Type de mouvement': { type: 'texte', valeur: "ajustement d'inventaire" },
      'Masse (g)': { type: 'nombre', valeur: 50 },
      Remarques: { type: 'texte', valeur: 'introuvable' },
    });
  });

  it('lot À trier : aucune ligne ajoutée, pas de récapitulatif', () => {
    const lot = lotV2(2, { masseTrieeG: null, masseBruteG: 1000 });
    const r = controlerCloture(saisie({ cloture: 'Introuvable', motif: '' }), ctx([lot]));
    expect(r.pret).toBe(true);
    expect(r.ecritures?.ajouts).toEqual([]);
    expect(r.recapitulatif).toBeNull();
    expect(r.ecritures?.completion?.attendu['Masse triée (g)']).toBeNull();
  });
});

describe('controlerCloture : fusionné', () => {
  const saisieFusion = (extra: Partial<SaisieCloture> = {}) =>
    saisie({ cloture: 'Fusionné', motif: '', destination: 'EXA-250003', ...extra });

  it('deux mouvements ±restant et identifiant exact de la destination (casse de la base)', () => {
    const r = controlerCloture(
      saisieFusion({ destination: 'exa-250003' }),
      ctx([avecRestant(), destDispo()], mvRestant),
    );
    expect(r.pret).toBe(true);
    expect(r.ecritures?.completion?.valeurs).toMatchObject({
      Clôture: { type: 'texte', valeur: 'Fusionné' },
      'Fusionné dans': { type: 'texte', valeur: 'EXA-250003' },
    });
    expect(r.ecritures?.completion?.attendu).toHaveProperty('Fusionné dans', null);
    const [sortie, entree] = r.ecritures?.ajouts ?? [];
    expect(sortie?.valeurs).toMatchObject({
      Identifiant: { type: 'texte', valeur: 'EXA-250002' },
      'Type de mouvement': { type: 'texte', valeur: 'fusion sortie' },
      'Masse (g)': { type: 'nombre', valeur: 342.125 },
      Remarques: { type: 'texte', valeur: 'Fusion dans EXA-250003' },
      Date: { type: 'date', serie: AUJOURDHUI },
    });
    expect(entree?.valeurs).toMatchObject({
      Identifiant: { type: 'texte', valeur: 'EXA-250003' },
      'Type de mouvement': { type: 'texte', valeur: 'fusion entrée' },
      'Masse (g)': { type: 'nombre', valeur: -342.125 },
      Remarques: { type: 'texte', valeur: 'Fusion depuis EXA-250002' },
      Date: { type: 'date', serie: AUJOURDHUI },
    });
    expect(r.recapitulatif).toBe('342,125 g seront ajoutés au lot EXA-250003');
  });

  it('la somme des deux masses est exactement nulle (restants à 3 décimales)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000_000_000 }), (milli) => {
        const restant = milli / 1000;
        const lot = lotV2(2, { masseTrieeG: restant });
        const r = controlerCloture(saisieFusion(), ctx([lot, destDispo()]));
        expect(r.pret).toBe(true);
        const masses = (r.ecritures?.ajouts ?? []).map((a) => {
          const m = a.valeurs['Masse (g)'];
          return m?.type === 'nombre' ? m.valeur : Number.NaN;
        });
        expect(masses).toHaveLength(2);
        expect(masses[0]! + masses[1]!).toBe(0);
        expect(masses[0]).toBe(restant);
      }),
      { numRuns: 50 },
    );
  });

  it('destination vide, inconnue, en double, identique', () => {
    const base = [avecRestant(), destDispo()];
    expect(
      codes(controlerCloture(saisieFusion({ destination: '' }), ctx(base, mvRestant))),
    ).toContain('destination_vide');
    const inconnue = controlerCloture(saisieFusion({ destination: 'ZZZ-9' }), ctx(base, mvRestant));
    expect(codes(inconnue)).toContain('destination_introuvable');
    expect(inconnue.problemes.find((p) => p.code === 'destination_introuvable')?.message).toBe(
      'Aucun lot ZZZ-9',
    );
    const doublon = controlerCloture(
      saisieFusion(),
      ctx([...base, destDispo(4, { identifiant: 'EXA-250003' })], mvRestant),
    );
    expect(codes(doublon)).toContain('destination_en_double');
    expect(
      codes(controlerCloture(saisieFusion({ destination: 'EXA-250002' }), ctx(base, mvRestant))),
    ).toContain('destination_identique');
  });

  it('destination clôturée ou sans masse triée : refusée ; Épuisée : acceptée', () => {
    const cloturee = controlerCloture(
      saisieFusion(),
      ctx([avecRestant(), destDispo(3, { cloture: 'Éliminé', dateCloture: 45950 })], mvRestant),
    );
    expect(codes(cloturee)).toContain('destination_cloturee');
    const sansStock = controlerCloture(
      saisieFusion(),
      ctx([avecRestant(), destDispo(3, { masseTrieeG: null })], mvRestant),
    );
    expect(codes(sansStock)).toContain('destination_sans_stock');
    const epuisee = controlerCloture(
      saisieFusion(),
      ctx(
        [avecRestant(), destDispo(3, { masseTrieeG: 10 })],
        [...mvRestant, mouvementV2(3, { identifiant: 'EXA-250003', masseG: 10 })],
      ),
    );
    expect(epuisee.pret).toBe(true);
  });

  it('source non Disponible (Épuisé, À trier) : fusion_sans_stock', () => {
    const epuise = controlerCloture(
      saisieFusion(),
      ctx(
        [avecRestant({ masseTrieeG: 10 }), destDispo()],
        [mouvementV2(2, { identifiant: 'EXA-250002', masseG: 10 })],
      ),
    );
    expect(codes(epuise)).toContain('fusion_sans_stock');
    const atrier = controlerCloture(
      saisieFusion(),
      ctx([lotV2(2, { masseTrieeG: null }), destDispo()]),
    );
    expect(codes(atrier)).toContain('fusion_sans_stock');
    expect(atrier.pret).toBe(false);
  });
});

describe('controlerCloture : états du lot, clôture et date', () => {
  it('lot déjà clôturé : deja_cloture ; clôture annulée : cloture_annulee', () => {
    const cloture = controlerCloture(
      saisie(),
      ctx([avecRestant({ cloture: 'Introuvable', dateCloture: 45950 })]),
    );
    expect(codes(cloture)).toContain('deja_cloture');
    const annulee = controlerCloture(
      saisie(),
      ctx([avecRestant({ cloture: 'Introuvable', dateCloture: 45950, clotureAnnulee: 45960 })]),
    );
    expect(codes(annulee)).toContain('cloture_annulee');
    expect(annulee.problemes.find((p) => p.code === 'cloture_annulee')?.message).toBe(
      'Cette clôture a été annulée. Pour clôturer à nouveau ce lot, demandez à Tanguy.',
    );
  });

  it('clôture vide ou « Épuisé (historique) » : cloture_absente', () => {
    for (const cloture of ['', 'Épuisé (historique)'] as unknown as SaisieCloture['cloture'][]) {
      const r = controlerCloture(saisie({ cloture }), ctx([avecRestant()], mvRestant));
      expect(codes(r)).toContain('cloture_absente');
      expect(r.pret).toBe(false);
    }
  });

  it('date de clôture future : erreur ; avant réception : avertissement', () => {
    const future = controlerCloture(saisie({ dateSerie: 46001 }), ctx([avecRestant()], mvRestant));
    expect(codes(future)).toContain('date_future');
    expect(future.pret).toBe(false);
    const avant = controlerCloture(
      saisie({ dateSerie: 45000 }),
      ctx([avecRestant({ dateReception: 45900 })], mvRestant),
    );
    expect(avant.problemes.find((p) => p.code === 'date_avant_reception')?.gravite).toBe(
      'avertissement',
    );
    expect(avant.pret).toBe(true);
  });

  it('lot introuvable', () => {
    const r = controlerCloture(saisie({ lot: 'ZZZ-1' }), ctx([avecRestant()]));
    expect(codes(r)).toContain('lot_introuvable');
    expect(r.ecritures).toBeNull();
  });
});

describe('règle de fusion unique', () => {
  it('fusionPossible : seulement pour un lot disponible', () => {
    expect(fusionPossible('disponible')).toBe(true);
    for (const f of ['a_trier', 'epuise', 'masse_inconnue', 'cloture', null] as const) {
      expect(fusionPossible(f)).toBe(false);
    }
  });
  it('cloturesPossibles : listes du classeur, fusion selon la famille', () => {
    const l = ['Éliminé', 'Fusionné', 'Introuvable', 'Épuisé (historique)'];
    expect(cloturesPossibles('disponible', l)).toEqual(['Éliminé', 'Fusionné', 'Introuvable']);
    expect(cloturesPossibles('a_trier', l)).toEqual(['Éliminé', 'Introuvable']);
    expect(cloturesPossibles('disponible', ['Éliminé'])).toEqual(['Éliminé']);
  });
});
