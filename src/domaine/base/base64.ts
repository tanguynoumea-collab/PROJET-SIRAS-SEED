// Base64 par morceaux : évite le dépassement de pile de String.fromCharCode sur de gros fichiers.
// Pas de Uint8Array.toBase64 (absent de Node 24.14.1).
const PAS = 0x8000;

export function versBase64(octets: Uint8Array): string {
  let binaire = '';
  for (let i = 0; i < octets.length; i += PAS) {
    binaire += String.fromCharCode(...octets.subarray(i, i + PAS));
  }
  return btoa(binaire);
}

export function depuisBase64(b64: string): Uint8Array {
  const binaire = atob(b64);
  const octets = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
  return octets;
}
