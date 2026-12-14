// Plugin Vite (serve seulement) : sert /base/SIRAS_base.json comme le ferait la publication,
// pour que npm run dev amorce la base par le même chemin que la production.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { FORMAT_ANNEXE } from '../../src/domaine/base/annexe';
import { versBase64 } from '../../src/domaine/base/base64';
import { sha256Hex } from '../../src/domaine/base/empreinte';
import { lireSignature, signerClasseur } from '../../src/domaine/base/signature';
import { detecterFormat } from '../../src/domaine/xlsx/format';
import { ouvrirClasseur } from '../../src/domaine/xlsx/zip';

export async function construireAnnexeDev(octets: Uint8Array, nom: string): Promise<string> {
  const zip = await ouvrirClasseur(octets);
  // DR2-B5 : une base au format 1 est servie telle quelle (la signature refuse le format 1) ;
  // l'app la refuse alors avec le message D-09 (format_ancien), ce que la recette 06-D8 doit voir à l'écran.
  const signe =
    detecterFormat(zip) !== 'v1' && lireSignature(zip) === null
      ? await signerClasseur(octets, new Date().toISOString())
      : octets;
  return JSON.stringify({
    format: FORMAT_ANNEXE,
    nom,
    octets: signe.length,
    sha256: await sha256Hex(signe),
    b64: versBase64(signe),
  });
}

export function choisirSource(): string {
  const env = process.env['SIRAS_ANNEXE_SOURCE'];
  if (env !== undefined && env !== '') return resolve(env);
  const prepare = resolve('donnees/prepare/Stock_graines_base_v2.xlsx');
  if (existsSync(prepare)) return prepare;
  return resolve('tests/fixtures/v2/mini-v2.xlsx');
}

export function annexeDev(): Plugin {
  const cache = new Map<string, string>();
  return {
    name: 'siras-annexe-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://local');
        if (url.pathname !== '/base/SIRAS_base.json') {
          next();
          return;
        }
        if (url.searchParams.get('annexe') === 'absente') {
          res.statusCode = 404;
          res.end('annexe absente');
          return;
        }
        const source = choisirSource();
        const cle = `${source}|${statSync(source).mtimeMs}`;
        const repondre = (texte: string): void => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(texte);
        };
        const connu = cache.get(cle);
        if (connu !== undefined) {
          repondre(connu);
          return;
        }
        const nom = source.replace(/\\/g, '/').split('/').pop() ?? 'SIRAS_base_dev.xlsx';
        construireAnnexeDev(new Uint8Array(readFileSync(source)), nom).then(
          (texte) => {
            cache.set(cle, texte);
            repondre(texte);
          },
          (e: unknown) => {
            res.statusCode = 500;
            res.end(e instanceof Error ? e.message : 'erreur');
          },
        );
      });
    },
  };
}
