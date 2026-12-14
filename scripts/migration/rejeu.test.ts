import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CHEMINS_REJEU,
  REFERENCES_PROTEGEES,
  comparerRejeu,
  decisionRejeu,
  recouvreReference,
  etapesRejeu,
  executerRejeu,
  preflightInventaire,
  type EtapeRejeu,
} from './rejeu';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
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

  it('refuse barre finale, double barre et dossier parent', () => {
    const i = 'C:/exemple/i.xlsx';
    expect(() =>
      etapesRejeu({ ...CHEMINS_REJEU, migration: 'donnees/migration/' }, i, RACINE),
    ).toThrow(/référence protégée/);
    expect(() =>
      etapesRejeu({ ...CHEMINS_REJEU, migration: 'donnees//migration' }, i, RACINE),
    ).toThrow(/référence protégée/);
    expect(() =>
      etapesRejeu({ ...CHEMINS_REJEU, decisions: 'donnees//migration/plan.json' }, i, RACINE),
    ).toThrow(/référence protégée/);
    expect(etapesRejeu(CHEMINS_REJEU, i, RACINE)).toHaveLength(7);
  });
});

describe('recouvreReference', () => {
  it.each([
    'donnees/migration/plan.json',
    'donnees//migration/plan.json',
    './donnees/migration/plan.json',
    'donnees\\migration\\PLAN.json',
    'donnees/migration/',
    'donnees/migration',
    'donnees',
  ])('recouvre une référence : %s', (chemin) => {
    expect(recouvreReference(RACINE, chemin)).not.toBeNull();
  });

  it.each([
    'donnees/migration/inventaire',
    'donnees/migration/inventaire/rejeu',
    'donnees/prepare/transmission',
  ])('laisse passer : %s', (chemin) => {
    expect(recouvreReference(RACINE, chemin)).toBeNull();
  });
});

describe('decisionRejeu', () => {
  it('rend 0 sans écart et inventaire intact', () => {
    expect(decisionRejeu({ ecarts: [], inventaireInchange: true })).toEqual({
      code: 0,
      messages: [],
    });
  });
  it('rend 1 avec un écart', () => {
    expect(
      decisionRejeu({
        ecarts: ['Le condensat du plan diffère au rejeu.'],
        inventaireInchange: true,
      }),
    ).toEqual({ code: 1, messages: ['Écart au rejeu : Le condensat du plan diffère au rejeu.'] });
  });
  it('rend 1 si l’inventaire a changé', () => {
    expect(decisionRejeu({ ecarts: [], inventaireInchange: false })).toEqual({
      code: 1,
      messages: ["L'inventaire a été modifié : échec."],
    });
  });
  it('cumule écarts puis inventaire', () => {
    const d = decisionRejeu({ ecarts: ['a', 'b'], inventaireInchange: false });
    expect(d.code).toBe(1);
    expect(d.messages).toEqual([
      'Écart au rejeu : a',
      'Écart au rejeu : b',
      "L'inventaire a été modifié : échec.",
    ]);
  });
});

describe('executerRejeu', () => {
  const etapes = etapesRejeu(CHEMINS_REJEU, 'C:/exemple/inventaire.xlsx');

  it('rend 0 quand tout réussit et appelle les sept étapes dans l’ordre', () => {
    const ex = (): { code: number; sortie: string } => ({ code: 0, sortie: 'ok' });
    const a = executerRejeu(etapes, ex, () => undefined);
    expect(a.code).toBe(0);
    expect(a.etapes.map((e) => e.nom)).toEqual([
      'preparation',
      'anomalies',
      'plan-seul',
      'migration',
      'porte-com',
      'rejeu',
      'transmission',
    ]);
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
