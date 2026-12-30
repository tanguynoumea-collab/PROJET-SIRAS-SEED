import { pluriel } from '../formats';

/** Trois noms au plus, puis « et 4 autres ». */
export function listeNoms(noms: readonly string[]): string {
  const montres = noms.slice(0, 3).join(', ');
  const reste = noms.length - 3;
  return reste > 0 ? `${montres} et ${pluriel(reste, 'autre')}` : montres;
}
