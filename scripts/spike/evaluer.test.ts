import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluer } from './evaluer.mjs';

type S = 'PASS' | 'FAIL';
const tout = (surcharge: Record<string, S> = {}) => {
  const base: Record<string, S> = {};
  for (const id of ['S1', 'S2', 'S3', 'S3b', 'S3c', 'S4a', 'S4b', 'S5', 'S6', 'S7', 'S8'])
    base[id] = 'PASS';
  const fusion = { ...base, ...surcharge };
  return { tests: Object.fromEntries(Object.entries(fusion).map(([k, v]) => [k, { statut: v }])) };
};

describe('evaluer (critère D-05)', () => {
  it('tout PASS : CONTINUER', () => {
    expect(evaluer(tout()).lignes).toEqual(['VERDICT: CONTINUER']);
  });
  it('S5 FAIL : ABANDON', () => {
    expect(evaluer(tout({ S5: 'FAIL' })).lignes[0]).toBe('VERDICT: ABANDON');
  });
  it('S5 absent : ABANDON', () => {
    const r = tout();
    delete r.tests['S5'];
    expect(evaluer(r).abandon).toBe(true);
  });
  it('S3 FAIL, S3b PASS : CONTINUER avec repli enveloppe-json', () => {
    const r = evaluer(tout({ S3: 'FAIL' }));
    expect(r.lignes).toContain('VERDICT: CONTINUER');
    expect(r.lignes).toContain('REPLI: enveloppe-json');
  });
  it('S3 et S3b FAIL, S3c PASS : CONTINUER avec repli db-200k', () => {
    const r = evaluer(tout({ S3: 'FAIL', S3b: 'FAIL' }));
    expect(r.lignes).toContain('VERDICT: CONTINUER');
    expect(r.lignes).toContain('REPLI: db-200k');
  });
  it('S3, S3b et S3c FAIL : ABANDON', () => {
    expect(evaluer(tout({ S3: 'FAIL', S3b: 'FAIL', S3c: 'FAIL' })).lignes[0]).toBe(
      'VERDICT: ABANDON',
    );
  });
  it('S2 FAIL : repli singlefile', () => {
    expect(evaluer(tout({ S2: 'FAIL' })).lignes).toContain('REPLI: singlefile');
  });
  it('S7 FAIL : repli H7', () => {
    expect(evaluer(tout({ S7: 'FAIL' })).lignes).toContain('REPLI: H7');
  });
  it('S8 FAIL : repli H7', () => {
    expect(evaluer(tout({ S8: 'FAIL' })).lignes).toContain('REPLI: H7');
  });
  it('JSON illisible : code de sortie 2', () => {
    const dossier = mkdtempSync(join(tmpdir(), 'spike-'));
    const f = join(dossier, 'x.json');
    writeFileSync(f, '{pas du json');
    const r = spawnSync(process.execPath, ['scripts/spike/evaluer.mjs', f], { encoding: 'utf8' });
    expect(r.status).toBe(2);
  });
  it('CLI : fichier valide, code 0', () => {
    const dossier = mkdtempSync(join(tmpdir(), 'spike-'));
    const f = join(dossier, 'x.json');
    writeFileSync(f, JSON.stringify(tout()));
    const r = spawnSync(process.execPath, ['scripts/spike/evaluer.mjs', f], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('VERDICT: CONTINUER');
  });
});
