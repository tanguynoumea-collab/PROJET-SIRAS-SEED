// Annexe de base : fichier JSON { format, nom, octets, sha256, b64 } décodé et contrôlé.
// Jamais de base vide : toute anomalie lève ErreurAnnexe.
import { z } from 'zod';
import { depuisBase64 } from './base64';
import { sha256Hex } from './empreinte';

export const FORMAT_ANNEXE = 'siras-base-v1';

export interface AnnexeBase {
  format: 'siras-base-v1';
  nom: string;
  octets: number;
  sha256: string;
  b64: string;
}

export const schemaAnnexe: z.ZodType<AnnexeBase> = z.strictObject({
  format: z.literal(FORMAT_ANNEXE),
  nom: z.string().min(1),
  octets: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  b64: z.string().min(1),
});

const MESSAGE = 'Le fichier de base reçu est abîmé : redemandez-le à Tanguy.';

export class ErreurAnnexe extends Error {
  readonly code: 'illisible' | 'empreinte';
  constructor(code: 'illisible' | 'empreinte', message: string) {
    super(message);
    this.name = 'ErreurAnnexe';
    this.code = code;
  }
}

export async function decoderAnnexe(texte: string): Promise<{ nom: string; octets: Uint8Array }> {
  const brut = texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte;
  let json: unknown;
  try {
    json = JSON.parse(brut);
  } catch {
    throw new ErreurAnnexe('illisible', MESSAGE);
  }
  const lu = schemaAnnexe.safeParse(json);
  if (!lu.success) throw new ErreurAnnexe('illisible', MESSAGE);
  let octets: Uint8Array;
  try {
    octets = depuisBase64(lu.data.b64);
  } catch {
    throw new ErreurAnnexe('illisible', MESSAGE);
  }
  if (octets.length !== lu.data.octets || (await sha256Hex(octets)) !== lu.data.sha256) {
    throw new ErreurAnnexe('empreinte', MESSAGE);
  }
  return { nom: lu.data.nom, octets };
}
