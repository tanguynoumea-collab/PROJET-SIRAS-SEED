// Détection du format d'une photo par ses octets : ni le type MIME ni l'extension ne sont fiables.

export type FormatImage = 'jpeg' | 'png' | 'webp' | 'heic' | 'inconnu';

const MARQUES_HEIC = ['heic', 'heix', 'hevc', 'mif1', 'msf1'];

function texte(octets: Uint8Array, debut: number, fin: number): string {
  let s = '';
  for (let i = debut; i < fin; i++) s += String.fromCharCode(octets[i] ?? 0);
  return s;
}

export function detecterFormat(octets: Uint8Array): FormatImage {
  if (octets.length >= 3 && octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff) {
    return 'jpeg';
  }
  if (
    octets.length >= 4 &&
    octets[0] === 0x89 &&
    octets[1] === 0x50 &&
    octets[2] === 0x4e &&
    octets[3] === 0x47
  ) {
    return 'png';
  }
  if (octets.length >= 12 && texte(octets, 0, 4) === 'RIFF' && texte(octets, 8, 12) === 'WEBP') {
    return 'webp';
  }
  if (octets.length >= 12 && texte(octets, 4, 8) === 'ftyp') {
    if (MARQUES_HEIC.includes(texte(octets, 8, 12))) return 'heic';
  }
  return 'inconnu';
}
