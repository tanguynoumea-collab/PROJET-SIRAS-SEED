import { describe, expect, it } from 'vitest';
import {
  classeurV2,
  listesV2,
  lotV2,
  mouvementV2,
  testV2,
} from '../../../tests/fabriques/classeurV2';
import type { LotV2, MouvementV2, TestV2 } from '../modele/typesV2';
import { calculerVue } from '../stock/vueLots';
import { NOTE_CLOTURE_ANNULEE, construireFicheLot } from './ficheLot';

const listes = listesV2();
function fiche(lot: LotV2, mouvements: MouvementV2[] = [], tests: TestV2[] = []) {
  const vue = calculerVue(classeurV2([lot], mouvements, tests, listes));
  return construireFicheLot(vue, listes, lot.ligne)!;
}
const base = { identifiant: 'EXA-1', numeroLot: '260101' };

describe('construireFicheLot', () => {
  it('null pour une ligne inconnue', () => {
    const vue = calculerVue(classeurV2([lotV2(2)]));
    expect(construireFicheLot(vue, listes, 99)).toBeNull();
  });

  it('Disponible : action principale de sortie', () => {
    const f = fiche(lotV2(2, base));
    expect(f.etiquette.tampon).toBeNull();
    expect(f.actionPrincipale).toBe('enregistrer_sortie');
    expect(f.autresActions).toEqual(['saisir_test', 'corriger_masse', 'cloturer']);
    expect(f.texteSansAction).toBeNull();
    expect(f.noteCloture).toBeNull();
    expect(f.restantTexte).toBe('500 g');
  });

  it('Épuisé : tampon et date du mouvement le plus récent', () => {
    const f = fiche(lotV2(2, { ...base, masseTrieeG: 100 }), [
      mouvementV2(2, { identifiant: 'EXA-1', masseG: 100, date: 46338 }),
    ]);
    expect(f.etiquette.tampon).toBe('ÉPUISÉ');
    expect(f.actionPrincipale).toBeNull();
    expect(f.autresActions).toEqual(['saisir_test', 'corriger_masse', 'cloturer']);
    expect(f.texteSansAction).toBe('Lot épuisé le 12/11/2026');
    const sans = fiche(lotV2(2, { ...base, masseTrieeG: 0 }));
    expect(sans.texteSansAction).toBe('Lot épuisé.');
  });

  // Changement de règle D-10 (14/12/2026) : plus de « aucune action » pour À trier, Masse inconnue
  // et clôturé ; l'action principale remplace les textes de phase 6.
  it('À trier, Masse inconnue et clôturé (table §15.5)', () => {
    const t = fiche(lotV2(2, { ...base, masseTrieeG: null }));
    expect(t.etiquette.tampon).toBe('À TRIER');
    expect(t.actionPrincipale).toBe('enregistrer_tri');
    expect(t.autresActions).toEqual(['saisir_test', 'sortie_brut', 'cloturer']);
    expect(t.texteSansAction).toBeNull();
    const m = fiche(lotV2(2, { ...base, masseTrieeG: null, masseBruteG: null }));
    expect(m.etiquette.tampon).toBe('MASSE INCONNUE');
    expect(m.actionPrincipale).toBe('enregistrer_masse_triee');
    expect(m.autresActions).toEqual(['saisir_test', 'cloturer']);
    expect(m.texteSansAction).toBeNull();
    const e = fiche(lotV2(2, { ...base, cloture: 'Éliminé' }));
    expect(e.etiquette.tampon).toBe('ÉLIMINÉ');
    expect(e.actionPrincipale).toBeNull();
    expect(e.autresActions).toEqual(['annuler_cloture']);
    expect(e.texteSansAction).toBe('Lot clôturé : Éliminé.');
    expect(e.noteCloture).toBeNull();
  });

  it('clôture annulée : statut calculé, pas de nouvelle clôture, note', () => {
    const f = fiche(lotV2(2, { ...base, cloture: 'Éliminé', clotureAnnulee: 46010 }));
    expect(f.statut).toBe('Disponible');
    expect(f.actionPrincipale).toBe('enregistrer_sortie');
    expect(f.autresActions).toEqual(['saisir_test', 'corriger_masse']);
    expect(f.noteCloture).toBe(NOTE_CLOTURE_ANNULEE);
  });

  it('mouvements typés', () => {
    const f = fiche(lotV2(2, base), [
      mouvementV2(2, { identifiant: 'EXA-1', masseG: 250, destination: 'Chantier X' }),
      mouvementV2(3, {
        identifiant: 'EXA-1',
        masseG: -92,
        typeMouvement: 'fusion entrée',
        porteSur: 'brut',
        date: 46100,
      }),
    ]);
    const parLigne = new Map(f.mouvements.map((m) => [m.ligne, m]));
    expect(parLigne.get(2)!.masseTexte).toBe('− 250 g');
    expect(parLigne.get(2)!.typeLibelle).toBe('Sortie chantier');
    expect(parLigne.get(2)!.detail).toBe('Chantier X');
    expect(parLigne.get(3)!.masseTexte).toBe('+ 92 g');
    expect(parLigne.get(3)!.entree).toBe(true);
    expect(parLigne.get(3)!.brut).toBe(true);
  });

  it('tests triés, dernier par type', () => {
    const f = fiche(
      lotV2(2, base),
      [],
      [
        testV2(2, { identifiant: 'EXA-1', date: 46000, grainesParGramme: 40 }),
        testV2(3, { identifiant: 'EXA-1', date: 46100, grainesParGramme: 69 }),
        testV2(4, {
          identifiant: 'EXA-1',
          type: 'germination',
          date: 46050,
          grainesParGramme: null,
          tauxGermination: 0.72,
        }),
      ],
    );
    expect(f.tests.map((t) => t.ligne)).toEqual([3, 4, 2]);
    expect(f.tests.map((t) => t.dernier)).toEqual([true, true, false]);
    expect(f.tests[0]!.valeurTexte).toBe('69 gr/g');
    expect(f.tests[1]!.valeurTexte).toBe('72 %');
    expect(f.tests[1]!.typeLibelle).toBe('Germination');
  });
});
