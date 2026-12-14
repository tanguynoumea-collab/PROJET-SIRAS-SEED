// Champ CSV pour Excel (séparateur point-virgule). SEC-102 : une valeur qui commence par =, +, -, @,
// une tabulation ou un retour chariot serait lue comme une formule : elle est préfixée d'une apostrophe.
const DEBUT_FORMULE = /^[=+\-@\t\r]/;

export function champCsv(v: string): string {
  const neutre = DEBUT_FORMULE.test(v) ? `'${v}` : v;
  return /[;"\r\n]/.test(neutre) ? `"${neutre.replace(/"/g, '""')}"` : neutre;
}
