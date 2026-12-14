// Détection du format d'une base. Le nom défini `SIRAS_FORMAT` (xl/workbook.xml) porte la version ;
// la propriété `SIRAS_FORMAT` de `docProps/custom.xml` (format de SIGNATURE) est une autre chose.
import { lireSchemasTables } from './schema';
import { lireTexte, type ZipClasseur } from './zip';

export type FormatClasseur = 'v2' | 'v1' | 'inconnu';

const NOM_FORMAT = /<definedName\b[^>]*\bname="SIRAS_FORMAT"[^>]*>([^<]*)<\/definedName>/;

export function detecterFormat(zip: ZipClasseur): FormatClasseur {
  const xml = lireTexte(zip, 'xl/workbook.xml');
  const m = NOM_FORMAT.exec(xml);
  if (m !== null) {
    const valeur = (m[1] ?? '')
      .replace(/&quot;/g, '"')
      .replace(/^=/, '')
      .replace(/"/g, '')
      .trim();
    return valeur === '2' ? 'v2' : 'inconnu';
  }
  return lireSchemasTables(zip).some((s) => s.nom === 'TabSorties') ? 'v1' : 'inconnu';
}
