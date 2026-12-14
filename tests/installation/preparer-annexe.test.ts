import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { decoderAnnexe } from '../../src/domaine/base/annexe';
import { miniV2Signee } from '../fixtures/baseV2';

const script = resolve('scripts/installation/preparer-annexe.ps1');
const tmp = mkdtempSync(join(tmpdir(), 'siras-annexe-'));
const fixture = join(tmp, 'source-v2.xlsx');
beforeAll(async () => {
  writeFileSync(fixture, await miniV2Signee());
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

function lancer(args: string[], cwd: string, userprofile: string) {
  const r = spawnSync(
    'powershell',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, ...args],
    { cwd, encoding: 'utf8', env: { ...process.env, USERPROFILE: userprofile } },
  );
  return { code: r.status, out: r.stdout };
}

describe.skipIf(process.platform !== 'win32')('preparer-annexe.ps1', () => {
  it('convertit le classeur donné en annexe UTF-8 sans BOM identique', async () => {
    const copie = join(tmp, 'SIRAS_base_20260101.xlsx');
    copyFileSync(fixture, copie);
    const sortie = join(tmp, 'SIRAS_ANNEXE');
    const r = lancer(['-Source', copie, '-Sortie', sortie], tmp, tmp);
    expect(r.code).toBe(0);
    const brut = readFileSync(join(sortie, 'base', 'SIRAS_base.json'));
    expect(brut[0]).not.toBe(0xef);
    const { octets } = await decoderAnnexe(brut.toString('utf8'));
    expect(Buffer.from(octets).equals(readFileSync(fixture))).toBe(true);
  });

  it('cherche dans le dossier courant puis Téléchargements, le plus récent', () => {
    const travail = join(tmp, 'travail');
    const profil = join(tmp, 'profil');
    mkdirSync(travail);
    mkdirSync(join(profil, 'Downloads'), { recursive: true });
    copyFileSync(fixture, join(travail, 'SIRAS_base_20260101.xlsx'));
    copyFileSync(fixture, join(profil, 'Downloads', 'SIRAS_base_20260202.xlsx'));
    const r = lancer(['-Sortie', join(tmp, 'S2')], travail, profil);
    expect(r.code).toBe(0);
    expect(r.out).toContain('CANDIDATS: 2');
    expect(r.out).toContain('SOURCE: ');
  });

  it('code 2 et AUCUN_FICHIER sans fichier', () => {
    const vide = join(tmp, 'vide');
    mkdirSync(vide);
    const r = lancer(['-Sortie', join(tmp, 'S3')], vide, vide);
    expect(r.code).toBe(2);
    expect(r.out).toContain('AUCUN_FICHIER');
  });

  it('code 3 et SORTIE_INTERDITE dans le dépôt', () => {
    const copie = join(tmp, 'SIRAS_base_20260101.xlsx');
    copyFileSync(fixture, copie);
    const r = lancer(['-Source', copie, '-Sortie', resolve('SIRAS_ANNEXE')], tmp, tmp);
    expect(r.code).toBe(3);
    expect(r.out).toContain('SORTIE_INTERDITE');
  });
});
