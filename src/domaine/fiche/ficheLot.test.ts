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

describe('construireFicheLot : renseignements (D-01 à D-03)', () => {
  const complet: Partial<LotV2> = {
    ...base,
    client: 'Client fictif',
    secondClient: 'Second client fictif',
    collecteur: 'Équipe fictive',
    nombreSacs: 3,
    lieuStockage: 'Local 1',
    dateTri: 46000,
    ancienNumero: '240012',
    cloture: 'Fusionné',
    motifCloture: 'Motif fictif',
    fusionneDans: 'EXA-2',
    dateCloture: 46010,
    clotureAnnulee: 46020,
    remarques: 'Première ligne\nSeconde ligne',
  };
  const fichePlusieurs = (lots: LotV2[]) =>
    construireFicheLot(calculerVue(classeurV2(lots, [], [], listes)), listes, lots[0]!.ligne)!;
  const fusion = (fiche: ReturnType<typeof fichePlusieurs>) =>
    fiche.renseignements.find((r) => r.libelle === 'Fusionné dans');

  it('lot complet : treize libellés dans l’ordre', () => {
    const f = fiche(lotV2(2, complet));
    expect(f.renseignements.map((r) => r.libelle)).toEqual([
      'Client',
      'Second client',
      'Collecteur',
      'Nombre de sacs',
      'Lieu de stockage',
      'Date de tri',
      'Ancien numéro',
      'Clôture',
      'Motif',
      'Date de clôture',
      'Fusionné dans',
      'Clôture annulée le',
      'Remarques',
    ]);
    const valeurs = new Map(f.renseignements.map((r) => [r.libelle, r.valeur]));
    expect(valeurs.get('Nombre de sacs')).toBe('3');
    expect(valeurs.get('Date de tri')).toBe('09/12/2025');
    expect(valeurs.get('Fusionné dans')).toBe('EXA-2');
    expect(valeurs.get('Remarques')).toBe('Première ligne\nSeconde ligne');
  });

  it('lot sans aucun de ces champs : liste vide', () => {
    expect(fiche(lotV2(2, base)).renseignements).toEqual([]);
  });

  it('zéro sac montré, texte d’espaces caché', () => {
    const f = fiche(lotV2(2, { ...base, nombreSacs: 0, client: '   ' }));
    expect(f.renseignements).toEqual([{ libelle: 'Nombre de sacs', valeur: '0' }]);
  });

  it('« Fusionné dans » désigne la ligne du seul lot portant l’identifiant', () => {
    const source = lotV2(2, { ...base, fusionneDans: '  exa-2 ' });
    expect(fusion(fichePlusieurs([source, lotV2(3, { identifiant: 'EXA-2' })]))?.ligneLot).toBe(3);
  });

  it('pas de ligne : aucun lot, deux lots, ou le lot affiché', () => {
    const source = lotV2(2, { ...base, fusionneDans: 'EXA-2' });
    const aucun = fusion(fichePlusieurs([source]));
    expect(aucun).toEqual({ libelle: 'Fusionné dans', valeur: 'EXA-2' });
    const deux = [source, lotV2(3, { identifiant: 'EXA-2' }), lotV2(4, { identifiant: 'exa-2' })];
    expect(fusion(fichePlusieurs(deux))?.ligneLot).toBeUndefined();
    const lui = lotV2(2, { ...base, fusionneDans: 'EXA-1' });
    expect(fusion(fichePlusieurs([lui]))?.ligneLot).toBeUndefined();
  });
});

describe('construireFicheLot : graines (D-04)', () => {
  const comptage = [testV2(2, { identifiant: 'EXA-1', grainesParGramme: 40 })];

  it('Disponible : texte inchangé', () => {
    expect(fiche(lotV2(2, base), [], comptage).grainesTexte).toMatch(/^≈ .* graines$/);
  });

  it('Épuisé ou clôturé avec un comptage : pas de nombre de graines', () => {
    expect(fiche(lotV2(2, { ...base, masseTrieeG: 0 }), [], comptage).grainesTexte).toBeNull();
    expect(fiche(lotV2(2, { ...base, cloture: 'Éliminé' }), [], comptage).grainesTexte).toBeNull();
  });
});

describe('construireFicheLot : mention « dernier » (D-16)', () => {
  const t = (ligne: number, extra: Partial<TestV2> = {}) =>
    testV2(ligne, { identifiant: 'EXA-1', date: 46000, grainesParGramme: 40, ...extra });
  const derniers = (tests: TestV2[]) =>
    fiche(lotV2(2, base), [], tests)
      .tests.filter((x) => x.dernier)
      .map((x) => x.ligne);

  it('à date égale, la mention est sur la ligne que le calcul retient', () => {
    const f = fiche(lotV2(2, base), [], [t(5), t(6, { grainesParGramme: 50 })]);
    expect(f.lot.dernierComptage?.valeur).toBe(40);
    expect(f.tests.map((x) => x.ligne)).toEqual([6, 5]);
    expect(f.tests.map((x) => x.dernier)).toEqual([false, true]);
  });

  it('un test sans valeur ne porte pas la mention', () => {
    expect(derniers([t(2), t(3, { date: 46100, grainesParGramme: null })])).toEqual([2]);
    expect(derniers([t(2, { grainesParGramme: null })])).toEqual([]);
  });

  it('type inconnu ou vide : jamais de mention', () => {
    expect(derniers([t(2, { type: 'autre' }), t(3, { type: null })])).toEqual([]);
  });
});
