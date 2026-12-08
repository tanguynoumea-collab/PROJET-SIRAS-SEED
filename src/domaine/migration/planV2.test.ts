import { describe, expect, it } from 'vitest';
import { LIGNES_MIN, SPEC_V2, colonnesSaisie } from '../modele/colonnesV2';
import { MARQUEUR_MIGRATION_V2 } from './marqueur';
import { canonique, schemaPlanV2, verifierPlanContreSpec, type PlanV2 } from './planV2';

function planMinimal(): PlanV2 {
  const tables: PlanV2['tables'] = {};
  for (const t of SPEC_V2.tables) {
    const lignes = t.nom === 'TabStock' || t.valeursFixes !== undefined ? 1 : 0;
    const colonnes: Record<string, (string | number | null)[]> = {};
    for (const c of colonnesSaisie(t)) {
      let v: string | number | null = null;
      if (t.nom === 'TabStock' && c.entete === 'Identifiant') v = 'TST-260101';
      if (t.valeursFixes !== undefined) v = t.valeursFixes[0] ?? null;
      colonnes[c.entete] = lignes === 1 ? [v] : [];
    }
    const min = t.preformatee ? LIGNES_MIN[t.nom as keyof typeof LIGNES_MIN] : Math.max(1, lignes);
    tables[t.nom] = { lignes, preformatees: min, colonnes };
  }
  return schemaPlanV2.parse({
    format: 'siras-plan-v2',
    version: 1,
    marqueur: MARQUEUR_MIGRATION_V2,
    source: { sha256: 'a'.repeat(64), lots: 1, sorties: 0 },
    spec: JSON.parse(JSON.stringify(SPEC_V2)) as unknown,
    instructions: [],
    tables,
    suivi: null,
    anomalies: [],
  });
}

const stock = (p: PlanV2) => p.tables['TabStock'] as PlanV2['tables'][string];

describe('plan de migration v2', () => {
  it('accepte un plan minimal', () => {
    expect(verifierPlanContreSpec(planMinimal())).toEqual([]);
  });

  it('refuse un marqueur différent', () => {
    const brut = { ...planMinimal(), marqueur: 'autre' };
    expect(schemaPlanV2.safeParse(brut).success).toBe(false);
  });

  it('signale une colonne manquante ou en trop', () => {
    const p = planMinimal();
    delete stock(p).colonnes['Remarques'];
    stock(p).colonnes['Intrus'] = [null];
    const e = verifierPlanContreSpec(p).join('\n');
    expect(e).toContain('TabStock, colonne « Remarques » : manquante');
    expect(e).toContain('TabStock, colonne « Intrus » : en trop');
  });

  it('signale une longueur différente de lignes', () => {
    const p = planMinimal();
    stock(p).colonnes['Remarques'] = [];
    expect(verifierPlanContreSpec(p).join('\n')).toContain(
      '« Remarques » : 0 valeurs pour 1 lignes',
    );
  });

  it('signale un mauvais type', () => {
    const p = planMinimal();
    stock(p).colonnes['Remarques'] = [12];
    stock(p).colonnes['Masse triée (g)'] = ['abc'];
    stock(p).colonnes['Date de tri'] = ['2026-01-01'];
    const e = verifierPlanContreSpec(p).join('\n');
    expect(e).toContain('« Remarques », ligne 1 : un texte est attendu');
    expect(e).toContain('« Masse triée (g) », ligne 1 : un nombre est attendu');
    expect(e).toContain('« Date de tri », ligne 1 : un nombre est attendu');
  });

  it('signale des lignes préformatées insuffisantes', () => {
    const p = planMinimal();
    stock(p).preformatees = 10;
    expect(verifierPlanContreSpec(p).join('\n')).toContain('TabStock : 10 lignes préformatées');
    const q = planMinimal();
    (q.tables['TabEspeces'] as PlanV2['tables'][string]).preformatees = 7;
    expect(verifierPlanContreSpec(q).join('\n')).toContain('TabEspeces : 7 lignes préformatées');
  });

  it('signale un identifiant invalide ou en double (sans casse)', () => {
    const p = planMinimal();
    const n = 3;
    stock(p).lignes = n;
    for (const c of colonnesSaisie(SPEC_V2.tables[0] as (typeof SPEC_V2.tables)[number])) {
      stock(p).colonnes[c.entete] = Array<string | number | null>(n).fill(null);
    }
    stock(p).colonnes['Identifiant'] = ['TST-260101', 'tst-260101', 'sans*lettre'];
    const e = verifierPlanContreSpec(p).join('\n');
    expect(e).toContain('ligne 2 : identifiant en double');
    expect(e).toContain('ligne 3 : identifiant invalide');
  });

  it('signale une table absente', () => {
    const p = planMinimal();
    delete p.tables['TabTests'];
    expect(verifierPlanContreSpec(p).join('\n')).toContain('Tableau TabTests : absent du plan');
  });

  it('canonique trie les clés récursivement', () => {
    expect(canonique({ b: 1, a: { d: [3, { y: 1, x: 2 }], c: null } })).toBe(
      '{"a":{"c":null,"d":[3,{"x":2,"y":1}]},"b":1}',
    );
  });

  it('tolère une spec dont les clés sont réordonnées', () => {
    const p = planMinimal();
    const spec = p.spec as Record<string, unknown>;
    p.spec = Object.fromEntries(Object.entries(spec).reverse());
    expect(verifierPlanContreSpec(p)).toEqual([]);
  });
});
