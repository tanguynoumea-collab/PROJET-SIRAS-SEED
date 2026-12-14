import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CHEMINS_REJEU,
  REFERENCES_PROTEGEES,
  comparerRejeu,
  etapesRejeu,
  executerRejeu,
  preflightInventaire,
  type EtapeRejeu,
} from './rejeu';
import { lireClasseur } from '../../src/domaine/xlsx/lecture';

const MINI_V1 = new Uint8Array(readFileSync('tests/fixtures/mini-classeur.xlsx'));
const MINI_V2 = new Uint8Array(readFileSync('tests/fixtures/v2/mini-v2.xlsx'));

describe('preflightInventaire', () => {
  it('accepte un classeur au format 1 et ne rend que des comptes', async () => {
    const r = await preflightInventaire(MINI_V1);
    const attendu = await lireClasseur(MINI_V1);
    expect(r.ok).toBe(true);
    expect(r.format).toBe('v1');
    expect(r.comptes?.lots).toBe(attendu.lots.length);
    expect(r.comptes?.sorties).toBe(attendu.sorties.length);
    expect(Array.isArray(r.alertes)).toBe(true);
    expect(Object.keys(r.comptes ?? {}).sort()).toEqual([
      'lots',
      'premiereLigneLibreStock',
      'sorties',
    ]);
  });

  it('refuse un classeur au format 2', async () => {
    const r = await preflightInventaire(MINI_V2);
    expect(r.ok).toBe(false);
    expect(r.motifs).toEqual(["Ce fichier n'est pas au format 1 attendu pour un inventaire."]);
  });

  it('refuse des octets qui ne sont pas un zip', async () => {
    const r = await preflightInventaire(new TextEncoder().encode('pas un zip'));
    expect(r.ok).toBe(false);
    expect(r.motifs).toEqual(["Ce fichier n'est pas un classeur Excel lisible."]);
  });
});

describe('etapesRejeu', () => {
  const etapes = etapesRejeu(CHEMINS_REJEU, 'C:/exemple/inventaire.xlsx');

  it('décrit sept étapes nommées', () => {
    expect(etapes.map((e) => e.nom)).toEqual([
      'preparation',
      'anomalies',
      'plan-seul',
      'migration',
      'porte-com',
      'rejeu',
      'transmission',
    ]);
  });

  it('ne cible aucune référence protégée', () => {
    const protegees = REFERENCES_PROTEGEES.map((p) => p.toLowerCase());
    for (const e of etapes) {
      expect(protegees).not.toContain(e.sortie.toLowerCase());
      for (const a of e.arguments) expect(protegees).not.toContain(a.toLowerCase());
    }
  });

  it('refuse une sortie qui recouvre une référence', () => {
    const s = { ...CHEMINS_REJEU, migration: 'donnees/migration/controle.json' };
    expect(() => etapesRejeu(s, 'C:/exemple/i.xlsx')).toThrow(/référence protégée/);
    const c = { ...CHEMINS_REJEU, decisions: 'donnees/migration/plan.json' };
    expect(() => etapesRejeu(c, 'C:/exemple/i.xlsx')).toThrow(/référence protégée/);
  });
});

describe('executerRejeu', () => {
  const etapes = etapesRejeu(CHEMINS_REJEU, 'C:/exemple/inventaire.xlsx');

  it('rend 0 quand tout réussit, et le même résultat au second passage', () => {
    const ex = (): { code: number; sortie: string } => ({ code: 0, sortie: 'ok' });
    const a = executerRejeu(etapes, ex, () => undefined);
    const b = executerRejeu(etapes, ex, () => undefined);
    expect(a.code).toBe(0);
    expect(a.etapes).toHaveLength(7);
    expect(b).toEqual(a);
  });

  it("s'arrête au code 2 de plan-seul et le rend tel quel", () => {
    const appelees: string[] = [];
    const ex = (e: EtapeRejeu): { code: number; sortie: string } => {
      appelees.push(e.nom);
      return { code: e.nom === 'plan-seul' ? 2 : 0, sortie: '' };
    };
    const r = executerRejeu(etapes, ex, () => undefined);
    expect(r.code).toBe(2);
    expect(r.arreteA).toBe('plan-seul');
    expect(appelees).toEqual(['preparation', 'anomalies', 'plan-seul']);
  });

  it('rend le code 1 d’une étape en échec', () => {
    const r = executerRejeu(
      etapes,
      (e) => ({ code: e.nom === 'migration' ? 1 : 0, sortie: '' }),
      () => undefined,
    );
    expect(r.code).toBe(1);
    expect(r.arreteA).toBe('migration');
  });
});

describe('comparerRejeu', () => {
  it('ne signale rien pour un rejeu identique et signale les écarts', () => {
    const a = { condensatPlan: 'a', empreinteContenu: 'b' };
    expect(comparerRejeu(a, { ...a })).toEqual([]);
    expect(comparerRejeu(a, { condensatPlan: 'x', empreinteContenu: 'y' })).toHaveLength(2);
  });
});
