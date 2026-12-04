// Contrôle d'intégrité : compare les octets décompressés des parties (jamais ceux du zip,
// que JSZip recompresse différemment).
import type { ZipClasseur } from './zip';

function memesOctets(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function comparerParties(
  avant: ZipClasseur,
  apres: ZipClasseur,
): { modifiees: string[]; ajoutees: string[]; manquantes: string[] } {
  const modifiees: string[] = [];
  const manquantes: string[] = [];
  const ajoutees: string[] = [];
  for (const [chemin, octets] of avant.parties) {
    const autre = apres.parties.get(chemin);
    if (autre === undefined) manquantes.push(chemin);
    else if (!memesOctets(octets, autre)) modifiees.push(chemin);
  }
  for (const chemin of apres.parties.keys()) {
    if (!avant.parties.has(chemin)) ajoutees.push(chemin);
  }
  return { modifiees, ajoutees, manquantes };
}
