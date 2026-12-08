// Identifiant du lot (D-11, Pitfall 4) : règle partagée par l'app et la migration.

export const LONGUEUR_MAX_IDENTIFIANT = 64;

/** Clé de comparaison sans casse, comme SUMIFS et « = » d'Excel. Aucun trim : Excel ne rogne pas. */
export function cleIdentifiant(id: string): string {
  return id.toLowerCase();
}

export type RaisonIdentifiantInvalide =
  | 'vide'
  | 'espaces_de_bord'
  | 'caractere_interdit'
  | 'sans_lettre'
  | 'trop_long';

const CARACTERES_INTERDITS = /[*?~<>=]/;
const CARACTERES_INTERDITS_TOUS = /[*?~<>=]/g;

export function verifierIdentifiant(
  id: string,
): { valide: true } | { valide: false; raison: RaisonIdentifiantInvalide } {
  if (id === '') return { valide: false, raison: 'vide' };
  if (id !== id.trim()) return { valide: false, raison: 'espaces_de_bord' };
  if (CARACTERES_INTERDITS.test(id)) return { valide: false, raison: 'caractere_interdit' };
  if (!/\p{L}/u.test(id)) return { valide: false, raison: 'sans_lettre' };
  if (id.length > LONGUEUR_MAX_IDENTIFIANT) return { valide: false, raison: 'trop_long' };
  return { valide: true };
}

export type CorrectionIdentifiant = 'code_absent' | 'espaces' | 'caractere_interdit';

/** Construit « code-numéro » ; corrige ce qui rendrait l'identifiant invalide et le signale. */
export function construireIdentifiant(
  code: string | null,
  numero: string,
): { identifiant: string; corrections: CorrectionIdentifiant[] } {
  const corrections = new Set<CorrectionIdentifiant>();
  let codeNet = (code ?? '').trim();
  if (codeNet === '') {
    codeNet = 'INCONNU';
    corrections.add('code_absent');
  }
  const numeroRogne = numero.trim();
  let numeroNet = numeroRogne.replace(/\s+/g, '-');
  if (numeroNet !== numero) corrections.add('espaces');
  const sansInterdit = (s: string): string => {
    if (CARACTERES_INTERDITS.test(s)) corrections.add('caractere_interdit');
    return s.replace(CARACTERES_INTERDITS_TOUS, '_');
  };
  codeNet = sansInterdit(codeNet);
  numeroNet = sansInterdit(numeroNet);
  const ordre: CorrectionIdentifiant[] = ['code_absent', 'espaces', 'caractere_interdit'];
  return {
    identifiant: `${codeNet}-${numeroNet}`,
    corrections: ordre.filter((c) => corrections.has(c)),
  };
}

/** Regroupe les lignes par lot (clé sans casse), ordre d'entrée conservé ; identifiants vides ignorés. */
export function indexerParIdentifiant<T extends { identifiant: string | null }>(
  lignes: readonly T[],
): Map<string, T[]> {
  const index = new Map<string, T[]>();
  for (const ligne of lignes) {
    if (ligne.identifiant === null || ligne.identifiant === '') continue;
    const cle = cleIdentifiant(ligne.identifiant);
    const groupe = index.get(cle);
    if (groupe) groupe.push(ligne);
    else index.set(cle, [ligne]);
  }
  return index;
}
