// Segment de chemin db d'un lot : chemin `photos/<segmentLot>` (contrat posé en phase 2,
// écrit en phase 3). Un chemin invalide lève un TypeError synchrone (C4).
const VALIDE = /^[A-Za-z0-9_\-.~:@+]{1,200}$/;

export function segmentLot(numero: string): string {
  if (VALIDE.test(numero) && numero !== '.' && numero !== '..') return numero;
  const hex = [...new TextEncoder().encode(numero)]
    .map((o) => o.toString(16).padStart(2, '0'))
    .join('');
  return ('x' + hex).slice(0, 200);
}
