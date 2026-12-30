// Libellés, ordre et texte des attributs d'une espèce (D-15, D-22). Module pur, sans React ni zip.
import { tableV2 } from '../modele/colonnesV2';
import type { CleAttribut } from './attributs';
import type { AttributEspece } from './modification';

/** Seuil et durée d'abord : ils débloquent les alertes (16.6). */
export const ORDRE_ATTRIBUTS: readonly CleAttribut[] = [
  'seuilMinimal',
  'dureeConservation',
  'famille',
  'port',
  'endemisme',
  'milieu',
  'typeGraine',
];

const UNITES: Partial<Record<CleAttribut, string>> = {
  seuilMinimal: 'g',
  dureeConservation: 'mois',
};

/** Long : l'en-tête de SPEC_V2. Court : sans l'unité entre parenthèses. */
export function libelleAttribut(cle: CleAttribut, forme: 'long' | 'court' = 'long'): string {
  const colonne = tableV2('TabEspeces').colonnes.find((c) => c.cle === cle);
  if (colonne === undefined) throw new Error(`Colonne ${cle} absente de TabEspeces dans SPEC_V2.`);
  return forme === 'long' ? colonne.entete : colonne.entete.replace(/\s*\([^)]*\)$/, '');
}

const ERREURS_EXCEL: ReadonlySet<string> = new Set([
  '#VALUE!',
  '#REF!',
  '#DIV/0!',
  '#N/A',
  '#NAME?',
  '#NULL!',
  '#NUM!',
]);

/** Un code d'erreur Excel se dit en français ; tout autre texte lu reste tel quel. */
export function texteIllisible(texte: string): string {
  return ERREURS_EXCEL.has(texte) ? 'erreur de calcul Excel' : texte;
}

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });

export function texteAttribut(cle: CleAttribut, a: AttributEspece): string {
  switch (a.etat) {
    case 'non_renseigne':
      return 'non renseigné';
    case 'illisible':
      // Une formule sans résultat en cache n'a aucun texte à montrer.
      return `illisible : ${a.texte === '' ? 'formule' : texteIllisible(a.texte)}`;
    case 'renseigne': {
      if (typeof a.valeur === 'string') return a.valeur;
      const unite = UNITES[cle];
      const n = nombre.format(a.valeur);
      return unite === undefined ? n : `${n} ${unite}`;
    }
  }
}
