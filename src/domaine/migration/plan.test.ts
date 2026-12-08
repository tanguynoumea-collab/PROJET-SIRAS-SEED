import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { classeurV1Synthetique, decisionsSynthetiques } from '../../../tests/migration/fabrique';
import { colonnesSaisie, tableV2 } from '../modele/colonnesV2';
import type { Classeur, Lot, Sortie } from '../modele/types';
import { cleIdentifiant, indexerParIdentifiant } from '../stock/identifiant';
import { arrondir3, calculerRestantV2 } from '../stock/statut';
import { restantV1 } from './lots';
import { ErreurMigration, condensatPlan, construirePlan, serialiserPlan } from './plan';
import { canonique, schemaPlanV2, verifierPlanContreSpec } from './planV2';
import { ORDRE_ANOMALIES_V2 } from './types';

const SHA = '0'.repeat(64);
const construire = (c: Classeur = classeurV1Synthetique()) =>
  construirePlan(c, decisionsSynthetiques(), { sourceSha256: SHA });

const colonne = (plan: ReturnType<typeof construire>, table: string, cle: string) => {
  const e = colonnesSaisie(tableV2(table)).find((c) => c.cle === cle)!.entete;
  return plan.tables[table]!.colonnes[e]!;
};

describe('construirePlan sur la fabrique', () => {
  const classeur = classeurV1Synthetique();
  const plan = construire(classeur);
  const suivi = plan.suivi as ReturnType<typeof construire>['suivi'] & {
    comptes: Record<string, number>;
  };

  it('passe le contrat et la spécification', () => {
    expect(schemaPlanV2.safeParse(plan).success).toBe(true);
    expect(verifierPlanContreSpec(plan)).toEqual([]);
  });

  it('comptes de lignes et préformatage', () => {
    const t = plan.tables;
    expect(t['TabStock']!.lignes).toBe(classeur.lots.length);
    expect(t['TabRepriseV1']!.lignes).toBe(classeur.lots.length);
    const ajustements = (suivi as unknown as { comptes: Record<string, number> }).comptes[
      'ajustements'
    ]!;
    expect(t['TabMouvements']!.lignes).toBe(classeur.sorties.length + ajustements);
    expect(t['TabStock']!.preformatees).toBe(5000);
    expect(t['TabMouvements']!.preformatees).toBe(10000);
    expect(t['TabTests']!.preformatees).toBe(5000);
  });

  it('4 500 lots : 6 000 lignes préformatées', () => {
    const base = classeurV1Synthetique();
    const lots: Lot[] = Array.from({ length: 4500 }, (_, i) => ({
      ...base.lots[0]!,
      ligne: i + 2,
      numeroLot: `26${String(i).padStart(4, '0')}`,
      remarques: null,
      masseTrieeG: 10,
    }));
    const p = construire({ ...base, lots, sorties: [] });
    expect(p.tables['TabStock']!.preformatees).toBe(6000);
  });

  it('anomalies triées', () => {
    const rang = plan.anomalies.map((a) =>
      ORDRE_ANOMALIES_V2.indexOf((a as { categorie: never }).categorie),
    );
    expect(rang).toEqual([...rang].sort((a, b) => a - b));
    expect(rang.every((r) => r >= 0)).toBe(true);
  });

  it('restant négatif signalé', () => {
    const cats = plan.anomalies.map((a) => (a as { categorie: string }).categorie);
    expect(cats).toContain('restant_negatif');
  });

  it('raisons d’écart', () => {
    const lots = (
      plan.suivi as { lots: { numeroLot: string; ligneV1: number; raisonsEcart: string[] }[] }
    ).lots;
    const ligne = (n: number) => lots.find((l) => l.ligneV1 === n)!;
    expect(ligne(22).raisonsEcart).toContain('sortie_ambigue');
    expect(ligne(23).raisonsEcart).toContain('sortie_ambigue');
    expect(ligne(9).raisonsEcart).toContain('masse_reprise_remarque');
    expect(ligne(8).raisonsEcart).toContain('masse_zero_sans_origine');
    expect(ligne(6).raisonsEcart).toEqual([]);
  });

  it('décision_sortie pour une orpheline rattachée', () => {
    const d = {
      ...decisionsSynthetiques(),
      sorties: [{ ligneV1: 6, numeroLot: '999000', identifiant: 'GTA-260103' }],
    };
    const p = construirePlan(classeur, d, { sourceSha256: SHA });
    const lots = (p.suivi as { lots: { identifiant: string; raisonsEcart: string[] }[] }).lots;
    expect(lots.find((l) => l.identifiant === 'GTA-260103')!.raisonsEcart).toContain(
      'decision_sortie',
    );
  });

  it('comptes de suivi', () => {
    const c = (plan.suivi as { comptes: Record<string, number> }).comptes;
    for (const cle of [
      'lots_vide',
      'lots_zero_avec_origine',
      'lots_negative',
      'ajustements',
      'ajustements_somme_g',
      'clients_scindes',
      'lieux_parentheses',
      'lieux_commune_seule',
      'lieux_decision',
      'sorties_vente',
      'sorties_semis pépinière',
      'sorties_rattachees',
      'sorties_ambigues',
      'sorties_orphelines',
      'tests_colonnes_v1',
      'tests_remarque_v1',
      'fragments_cloture',
      'fragments_masse_origine',
    ]) {
      expect(c, cle).toHaveProperty([cle]);
    }
    expect(c['sorties_ambigues']).toBe(1);
    expect(c['sorties_orphelines']).toBe(1);
    expect(c['clients_scindes']).toBe(1);
  });

  it('tests lus dans les remarques et les colonnes', () => {
    const types = colonne(plan, 'TabTests', 'type');
    expect(types).toContain('comptage');
    expect(types).toContain('germination');
    expect(colonne(plan, 'TabTests', 'source')).toContain('remarque v1');
  });

  it('décision inapplicable : classeur changé', () => {
    const d = {
      ...decisionsSynthetiques(),
      massesInconnues: [
        { ligneV1: 8, numeroLot: '000000', masseTrieeG: 1, cloture: null, motif: null },
      ],
    };
    expect(() => construirePlan(classeur, d, { sourceSha256: SHA })).toThrow(ErreurMigration);
  });
});

describe('déterminisme', () => {
  it('même octets, même condensat, ni date ni chemin', () => {
    const a = serialiserPlan(construire());
    const b = serialiserPlan(construire());
    expect(a).toBe(b);
    expect(condensatPlan(a)).toBe(condensatPlan(b));
    expect(condensatPlan(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toMatch(/[A-Za-z]:[\\/]/);
    expect(a).not.toMatch(/20[0-9]{2}-[0-9]{2}-[0-9]{2}T/);
  });
  it('forme canonique terminée par un saut de ligne', () => {
    const texte = serialiserPlan(construire());
    expect(texte.endsWith('\n')).toBe(true);
    const sans = texte.slice(0, -1);
    expect(canonique(JSON.parse(sans))).toBe(sans);
  });
});

describe('conservation du restant (fast-check)', () => {
  const millis = fc.integer({ min: 0, max: 500_000 }).map((n) => n / 1000);
  const lotArb = fc.record({
    masse: fc.option(millis, { nil: null }),
    origine: fc.option(millis, { nil: null }),
    cloture: fc.boolean(),
    sorties: fc.array(millis, { maxLength: 3 }),
  });

  interface Entree {
    masse: number | null;
    origine: number | null;
    cloture: boolean;
    sorties: number[];
  }

  function fabriquer(entrees: Entree[]): Classeur {
    const base = classeurV1Synthetique();
    const lots: Lot[] = [];
    const sorties: Sortie[] = [];
    entrees.forEach((e, i) => {
      const numero = `26${String(i).padStart(4, '0')}`;
      const morceaux: string[] = [];
      if (e.origine !== null) morceaux.push(`Masse triée d'origine : ${e.origine} g`);
      if (e.cloture) morceaux.push('entièrement semé');
      lots.push({
        ...base.lots[0]!,
        ligne: i + 2,
        numeroLot: numero,
        masseTrieeG: e.masse,
        masseBruteG: null,
        remarques: morceaux.length === 0 ? null : morceaux.join(' ; '),
      });
      e.sorties.forEach((p, j) =>
        sorties.push({
          ...base.sorties[0]!,
          ligne: sorties.length + 2 + j * 0,
          numeroLot: numero,
          poidsFourniG: p,
          destination: null,
          remarques: null,
        }),
      );
    });
    return { ...base, lots, sorties };
  }

  it('restant v1 = restant v2 sans raison d’écart ; somme des ajustements', () => {
    fc.assert(
      fc.property(fc.array(lotArb, { minLength: 1, maxLength: 12 }), (entrees) => {
        const classeur = fabriquer(entrees);
        const plan = construire(classeur);
        const suivi = plan.suivi as {
          lots: {
            ligneV1: number;
            identifiant: string;
            masseTrieeV1: number | null;
            masseTrieeV2: number | null;
            raisonsEcart: string[];
          }[];
          comptes: Record<string, number>;
        };
        const ids = colonne(plan, 'TabMouvements', 'identifiant');
        const porte = colonne(plan, 'TabMouvements', 'porteSur');
        const masses = colonne(plan, 'TabMouvements', 'masse');
        const index = indexerParIdentifiant(
          ids.map((identifiant, i) => ({
            identifiant: identifiant as string | null,
            porteSur: porte[i] as string | null,
            masseG: masses[i] as number | null,
          })),
        );
        let attendu = 0;
        for (const l of suivi.lots) {
          const lot = classeur.lots.find((x) => x.ligne === l.ligneV1)!;
          const v1 = restantV1(
            lot.masseTrieeG,
            classeur.sorties.filter((s) => s.numeroLot === lot.numeroLot),
          );
          const v2 = calculerRestantV2(
            l.masseTrieeV2,
            index.get(cleIdentifiant(l.identifiant)) ?? [],
          );
          if (l.raisonsEcart.length === 0) expect(v2).toBe(v1);
          if (
            l.masseTrieeV1 !== null &&
            l.masseTrieeV2 !== null &&
            l.masseTrieeV2 > l.masseTrieeV1
          ) {
            attendu += l.masseTrieeV2 - l.masseTrieeV1;
          }
        }
        expect(arrondir3(suivi.comptes['ajustements_somme_g']!)).toBe(arrondir3(attendu));
      }),
      { numRuns: 200 },
    );
  });
});
