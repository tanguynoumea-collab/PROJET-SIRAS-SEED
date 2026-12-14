// Gate du bundle précompilé versionné dans publication/ : casse si le manifeste ou les fichiers divergent.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLES = ['app', 'spike_v1'] as const;
const MOTIFS_FACTICE = [
  'SIRAS_FACTICE_7f3a',
  'creerClaudeFactice',
  'adaptateur factice actif',
  'installerFactice',
];

function lireJson(chemin: string): unknown {
  const texte = readFileSync(chemin, 'utf8');
  return JSON.parse(texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte);
}

function lister(dossier: string): string[] {
  const sortie: string[] = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) sortie.push(...lister(chemin));
    else sortie.push(chemin);
  }
  return sortie;
}

const bloc = z.strictObject({
  file_path: z.string(),
  files: z.array(z.string()).min(1).max(255),
  capabilities: z.record(z.string(), z.unknown()),
  consigne: z.string(),
});
const empreinte = z.strictObject({
  algorithme: z.literal('sha256'),
  valeur: z.string().regex(/^[0-9a-f]{64}$/),
  fichiers: z.number().int().positive(),
});
// 07.2 D-05 : facultative tant que publication/ n'est pas régénéré (D-06) ; jamais comparée aux sources ici.
const schema = z.strictObject({
  note: z.string(),
  app: bloc,
  spike_v1: bloc,
  empreinte: empreinte.optional(),
});

const cheminManifeste = join(racine, 'publication', 'A_PUBLIER.json');
const brut = (): unknown => lireJson(cheminManifeste);
const manifeste = (): z.infer<typeof schema> => schema.parse(brut());

describe('publication/A_PUBLIER.json', () => {
  it('existe et respecte le schéma strict', () => {
    expect(existsSync(cheminManifeste)).toBe(true);
    expect(() => manifeste()).not.toThrow();
  });

  it.each(CLES)('%s : chemins valides et existants', (k) => {
    const b = manifeste()[k];
    expect(b.file_path).toBe(`publication/${k}/index.html`);
    for (const chemin of [b.file_path, ...b.files]) {
      expect(chemin.startsWith(`publication/${k}/`)).toBe(true);
      expect(chemin).not.toContain('\\');
      expect(chemin).not.toContain('..');
      expect(chemin.endsWith('.map')).toBe(false);
      expect(existsSync(join(racine, chemin))).toBe(true);
    }
  });

  it.each(CLES)('%s : aucun fichier orphelin', (k) => {
    const b = manifeste()[k];
    const presents = lister(join(racine, 'publication', k))
      .map((f) => relative(racine, f).split(sep).join('/'))
      .sort();
    expect(presents).toEqual([b.file_path, ...b.files].sort());
  });

  it('capacités identiques aux manifestes sources, images actives', () => {
    const m = manifeste();
    expect(m.app.capabilities).toEqual(lireJson(join(racine, 'capabilities.json')));
    expect(m.spike_v1.capabilities).toEqual(lireJson(join(racine, 'spike', 'capabilities.json')));
    for (const k of CLES) {
      const sample = m[k].capabilities.sample as { images?: boolean };
      expect(sample.images).toBe(true);
    }
  });

  it.each(CLES)('%s : les ressources de index.html sont listées, aucun réseau', (k) => {
    const b = manifeste()[k];
    const html = readFileSync(join(racine, b.file_path), 'utf8');
    const listes = new Set(b.files);
    const refs = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((r) => r[1] ?? '');
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) expect(listes.has(`publication/${k}/${ref.slice(2)}`)).toBe(true);
    expect(html).not.toMatch(/<script[^>]*src="http/);
    expect(html).not.toMatch(/<link[^>]*href="http/);
  });

  it('aucun factice dans le build de publication/app', () => {
    for (const f of lister(join(racine, 'publication', 'app'))) {
      const contenu = readFileSync(f, 'utf8');
      for (const motif of MOTIFS_FACTICE) expect(contenu).not.toContain(motif);
    }
  });

  it("aucune donnée de l'utilisatrice dans publication/", () => {
    for (const f of lister(join(racine, 'publication'))) {
      const chemin = relative(racine, f).split(sep).join('/');
      expect(chemin.endsWith('.xlsx')).toBe(false);
      expect(chemin).not.toContain('/base/');
      // Faux positif connu : la graine factice du spike S9 (1 Mio de remplissage synthétique, sans donnée réelle).
      if (/^publication\/spike_v1\/assets\/seed-factice-[^/]+\.js$/.test(chemin)) continue;
      expect(/[A-Za-z0-9+/]{100000,}/.test(readFileSync(f, 'utf8'))).toBe(false);
    }
  });
});
