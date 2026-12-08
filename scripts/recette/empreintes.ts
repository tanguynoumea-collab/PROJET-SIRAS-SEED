// Garde D-07 (phase 04.3) : recherche, dans des fichiers, de valeurs réelles des listes par empreinte sha256.
// Module pur : aucune lecture de donnees/. Ne rend ni ne journalise jamais une forme, seulement chemin et ligne.
import { createHash } from 'node:crypto';
import { z } from 'zod';

export const LONGUEUR_MIN_EMPREINTE = 6;
export const MOTS_MAX = 4;

export function sha256(texte: string): string {
  return createHash('sha256').update(texte).digest('hex');
}

export function mots(texte: string): string[] {
  return texte
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Forme normalisée d'une valeur (4 premiers mots), ou null si elle est trop courte pour être cherchée. */
export function formeDeValeur(valeur: string): string | null {
  const forme = mots(valeur).slice(0, MOTS_MAX).join(' ');
  return forme.length >= LONGUEUR_MIN_EMPREINTE ? forme : null;
}

const empreinteHex = z.string().regex(/^[0-9a-f]{64}$/);

export const schemaFichierEmpreintes = z.strictObject({
  version: z.literal(1),
  longueurMin: z.literal(6),
  empreintes: z.array(empreinteHex),
  exceptions: z.array(
    z.strictObject({
      empreinte: empreinteHex,
      raison: z.string().min(1),
      chemins: z.array(z.string()).optional(),
    }),
  ),
});

export type FichierEmpreintes = z.infer<typeof schemaFichierEmpreintes>;

export function chercherEmpreintes(
  fichiers: readonly { chemin: string; texte: string }[],
  f: FichierEmpreintes,
): { chemin: string; ligne: number }[] {
  const connues = new Set(f.empreintes);
  const cache = new Map<string, string>();
  const empreinteDe = (forme: string): string => {
    let h = cache.get(forme);
    if (h === undefined) {
      h = sha256(forme);
      cache.set(forme, h);
    }
    return h;
  };
  const neutralisee = (h: string, chemin: string): boolean =>
    f.exceptions.some(
      (x) => x.empreinte === h && (x.chemins === undefined || x.chemins.includes(chemin)),
    );
  const resultat: { chemin: string; ligne: number }[] = [];
  for (const { chemin, texte } of fichiers) {
    texte.split(/\r\n|\r|\n/).forEach((ligne, i) => {
      const m = mots(ligne);
      let touchee = false;
      for (let d = 0; d < m.length && !touchee; d++) {
        for (let n = 1; n <= MOTS_MAX && d + n <= m.length; n++) {
          const forme = m.slice(d, d + n).join(' ');
          if (forme.length < LONGUEUR_MIN_EMPREINTE) continue;
          const h = empreinteDe(forme);
          if (connues.has(h) && !neutralisee(h, chemin)) {
            touchee = true;
            break;
          }
        }
      }
      if (touchee) resultat.push({ chemin, ligne: i + 1 });
    });
  }
  return resultat;
}
