import { beforeEach, describe, expect, it } from 'vitest';
import { classeurV1Synthetique, decisionsSynthetiques } from '../../../tests/migration/fabrique';
import { SPEC_V2, colonnesSaisie } from '../modele/colonnesV2';
import { cleIdentifiant, indexerParIdentifiant } from '../stock/identifiant';
import {
  calculerRestantV2,
  calculerStatutV2,
  dernierTest,
  grainesDisponibles,
  type MouvementPourStock,
  type TestPourDernier,
} from '../stock/statut';
import type { TableLue, ValeurLue, LigneLue } from '../xlsx/tables';
import { controlerV2 } from './controle';
import { construirePlan } from './plan';
import type { PlanV2 } from './planV2';
import type { SuiviMigration } from './types';

const SHA = 'a'.repeat(64);

const entete = (table: string, cle: string): string =>
  SPEC_V2.tables.find((t) => t.nom === table)!.colonnes.find((c) => c.cle === cle)!.entete;

/** Simule ce que ferait Excel : colonnes de saisie recopiées, colonnes calculées recalculées. */
function tablesDepuisPlan(plan: PlanV2): Map<string, TableLue> {
  const brut = new Map<string, LigneLue[]>();
  for (const t of SPEC_V2.tables) {
    const d = plan.tables[t.nom]!;
    const lignes: LigneLue[] = [];
    for (let i = 0; i < d.lignes; i++) {
      const valeurs: Record<string, ValeurLue> = {};
      for (const c of t.colonnes) valeurs[c.entete] = null;
      for (const c of colonnesSaisie(t)) valeurs[c.entete] = d.colonnes[c.entete]![i] ?? null;
      lignes.push({ ligne: i + 2, valeurs });
    }
    brut.set(t.nom, lignes);
  }
  const num = (v: ValeurLue | undefined): number | null => (typeof v === 'number' ? v : null);
  const txt = (v: ValeurLue | undefined): string | null => (typeof v === 'string' ? v : null);
  const mouvs = indexerParIdentifiant<MouvementPourStock>(
    brut.get('TabMouvements')!.map((l) => ({
      identifiant: txt(l.valeurs[entete('TabMouvements', 'identifiant')]),
      porteSur: txt(l.valeurs[entete('TabMouvements', 'porteSur')]),
      masseG: num(l.valeurs[entete('TabMouvements', 'masse')]),
    })),
  );
  type T = TestPourDernier & { gpg: number | null; taux: number | null };
  const tests = indexerParIdentifiant<T>(
    brut.get('TabTests')!.map((l) => ({
      identifiant: txt(l.valeurs[entete('TabTests', 'identifiant')]),
      date: num(l.valeurs[entete('TabTests', 'date')]),
      type: txt(l.valeurs[entete('TabTests', 'type')]),
      valeur: null,
      gpg: num(l.valeurs[entete('TabTests', 'grainesParGramme')]),
      taux: num(l.valeurs[entete('TabTests', 'tauxGermination')]),
    })),
  );
  for (const l of brut.get('TabStock')!) {
    const e = (cle: string): string => entete('TabStock', cle);
    const id = txt(l.valeurs[e('identifiant')])!;
    const cle = cleIdentifiant(id);
    const triee = num(l.valeurs[e('masseTriee')]);
    const restant = calculerRestantV2(triee, mouvs.get(cle) ?? []);
    const statut = calculerStatutV2({
      masseBruteG: num(l.valeurs[e('masseBrute')]),
      masseTrieeG: triee,
      cloture: txt(l.valeurs[e('cloture')]),
      clotureAnnulee: l.valeurs[e('clotureAnnulee')] as string | number | null,
      restantG: restant,
    });
    const ts = tests.get(cle) ?? [];
    const cpt = dernierTest(
      ts.map((t) => ({ ...t, valeur: t.gpg })),
      'comptage',
    );
    const ger = dernierTest(
      ts.map((t) => ({ ...t, valeur: t.taux })),
      'germination',
    );
    l.valeurs[e('restantTrie')] = restant;
    l.valeurs[e('statut')] = statut;
    l.valeurs[e('dernierComptage')] = cpt?.date ?? null;
    l.valeurs[e('grainesParGramme')] = cpt === null ? null : cpt.valeur;
    l.valeurs[e('dernierTestGermination')] = ger?.date ?? null;
    l.valeurs[e('tauxGermination')] = ger === null ? null : ger.valeur;
    l.valeurs[e('grainesDisponibles')] = grainesDisponibles(
      restant,
      cpt === null ? null : cpt.valeur,
    );
  }
  const tables = new Map<string, TableLue>();
  for (const t of SPEC_V2.tables) {
    const preformatees = plan.tables[t.nom]!.preformatees;
    tables.set(t.nom, {
      schema: {
        nom: t.nom,
        feuille: t.feuille,
        cheminFeuille: '',
        cheminTable: '',
        ref: '',
        premiereLigne: 2,
        derniereLigne: 1 + preformatees,
        colonnes: [],
      },
      lignes: brut.get(t.nom)!,
      lignesVides: 0,
    });
  }
  return tables;
}

let plan: PlanV2;
let tables: Map<string, TableLue>;
const classeurV1 = classeurV1Synthetique();

beforeEach(() => {
  plan = construirePlan(classeurV1, decisionsSynthetiques(), { sourceSha256: SHA });
  tables = tablesDepuisPlan(plan);
});

const controle = (): ReturnType<typeof controlerV2> =>
  controlerV2({ classeurV1, plan, tables, erreursCache: [] });

const ligneLot = (i: number): LigneLue => tables.get('TabStock')!.lignes[i]!;

describe('controlerV2', () => {
  it('rend un verdict positif sur la transformation synthétique', () => {
    const r = controle();
    expect(r.verdict.motifs).toEqual([]);
    expect(r.verdict.ok).toBe(true);
    expect(r.parite).toEqual([]);
    expect(r.ecartsPlan).toEqual([]);
    expect(r.masses.residu).toBe(0);
    expect(r.comptes.lotsV1).toBe(r.comptes.lotsV2);
    expect(r.comptes.lotsV2).toBe(r.comptes.lotsPlan);
    expect(r.comptes.mouvementsV2).toBe(
      r.comptes.sortiesV1 + (plan.suivi as SuiviMigration).comptes['ajustements']!,
    );
  });

  it('chaque écart de restant porte ses raisons ; explique suit les raisons', () => {
    const r = controle();
    expect(r.ecartsLots.length).toBeGreaterThan(0);
    for (const e of r.ecartsLots) expect(e.explique).toBe(e.raisons.length > 0);
    expect(r.ecartsLots.every((e) => e.explique)).toBe(true);
  });

  it('une valeur de restant modifiée de 0.001 donne une entrée de parité', () => {
    const e = entete('TabStock', 'restantTrie');
    const ligne = ligneLot(0);
    ligne.valeurs[e] = ((ligne.valeurs[e] as number | null) ?? 0) + 0.001;
    const r = controle();
    expect(r.parite.some((p) => p.colonne === e)).toBe(true);
    expect(r.verdict.ok).toBe(false);
  });

  it('un statut en cache modifié donne une entrée de parité', () => {
    ligneLot(0).valeurs[entete('TabStock', 'statut')] = 'Inventé';
    const r = controle();
    expect(r.parite.some((p) => p.colonne === entete('TabStock', 'statut'))).toBe(true);
    expect(r.verdict.ok).toBe(false);
  });

  it('une cellule en erreur fait échouer le verdict', () => {
    const r = controlerV2({
      classeurV1,
      plan,
      tables,
      erreursCache: [{ table: 'TabStock', ligne: 2, entete: 'Statut', code: '#VALEUR!' }],
    });
    expect(r.verdict.ok).toBe(false);
  });

  it('une saisie différente du plan donne un écart au plan', () => {
    const e = entete('TabStock', 'masseTriee');
    const l = ligneLot(1);
    l.valeurs[e] = ((l.valeurs[e] as number | null) ?? 0) + 5;
    const r = controle();
    expect(r.ecartsPlan.length).toBeGreaterThan(0);
    expect(r.verdict.ok).toBe(false);
  });

  it('un lot retiré donne des comptes incohérents', () => {
    tables.get('TabStock')!.lignes.pop();
    const r = controle();
    expect(r.comptes.lotsV2).toBe(r.comptes.lotsV1 - 1);
    expect(r.verdict.ok).toBe(false);
  });

  it('un écart de restant sans raison fait échouer le verdict', () => {
    const suivi = plan.suivi as SuiviMigration;
    const avec = suivi.lots.find((l) => l.raisonsEcart.length > 0);
    expect(avec).toBeDefined();
    avec!.raisonsEcart = [];
    const r = controle();
    expect(r.verdict.ok).toBe(false);
    expect(r.verdict.motifs.join(' ')).toContain('écart de restant non expliqué');
  });

  it('parEspece cumule les restants connus et compte les lots en écart', () => {
    const r = controle();
    expect(r.parEspece.length).toBeGreaterThan(0);
    const total = r.parEspece.reduce((n, e) => n + e.lotsEnEcart, 0);
    expect(total).toBe(r.ecartsLots.length);
    for (const e of r.parEspece) {
      expect(Math.abs(e.ecart - (e.restantV2 - e.restantV1))).toBeLessThan(0.0011);
    }
  });

  it('categories : une ligne par catégorie de masse avec son action', () => {
    const r = controle();
    expect(r.categories).toHaveLength(8);
    expect(r.categories.every((c) => c.action.length > 0)).toBe(true);
    expect(r.categories.reduce((n, c) => n + c.lots, 0)).toBe(r.comptes.lotsV1);
    const zero = r.categories.find((c) => c.categorie === 'zero_avec_origine')!;
    expect(zero.action).toContain('restant inchangé (0)');
  });

  it('préformatage insuffisant : verdict faux', () => {
    const t = tables.get('TabStock')!;
    t.schema = { ...t.schema, derniereLigne: 100 };
    const r = controle();
    expect(r.verdict.ok).toBe(false);
    expect(r.verdict.motifs.join(' ')).toContain('préformatage insuffisant');
  });
});
