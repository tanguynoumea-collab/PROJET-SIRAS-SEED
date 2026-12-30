// Mini-base v2 dont TabEspeces est réécrit avec des espèces fictives. Jamais importé par src/.
import { tableV2 } from '../../src/domaine/modele/colonnesV2';
import type { CleAttribut } from '../../src/domaine/especes/attributs';
import { lireSchemasTables } from '../../src/domaine/xlsx/schema';
import { lireTexte, ouvrirClasseur, regenererClasseur } from '../../src/domaine/xlsx/zip';

export type CelluleFictive =
  | string
  | number
  | boolean
  | { erreur: string }
  /** Cellule à formule, avec son résultat en cache (valeur ou code d'erreur), s'il y en a un. */
  | { formule: string; valeur?: string | number; erreur?: string };
export interface EspeceFictive {
  code: string | null;
  espece: string;
  attributs?: Partial<Record<CleAttribut, CelluleFictive>>;
}

const echapper = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function cellule(ref: string, style: number, v: CelluleFictive | null): string {
  const debut = `<c r="${ref}" s="${style}"`;
  if (v === null) return `${debut}/>`;
  if (typeof v === 'string') {
    return `${debut} t="inlineStr"><is><t xml:space="preserve">${echapper(v)}</t></is></c>`;
  }
  if (typeof v === 'number') return `${debut}><v>${v}</v></c>`;
  if (typeof v === 'boolean') return `${debut} t="b"><v>${v ? 1 : 0}</v></c>`;
  if (!('formule' in v)) return `${debut} t="e"><v>${echapper(v.erreur)}</v></c>`;
  const f = `<f>${echapper(v.formule)}</f>`;
  if (v.erreur !== undefined) return `${debut} t="e">${f}<v>${echapper(v.erreur)}</v></c>`;
  if (typeof v.valeur === 'string') return `${debut} t="str">${f}<v>${echapper(v.valeur)}</v></c>`;
  return `${debut}>${f}${v.valeur === undefined ? '' : `<v>${v.valeur}</v>`}</c>`;
}

/** Styles de la fixture mini-v2 : texte, entier (durée), décimal (seuil). */
const STYLES = { texte: 1, entier: 4, decimal: 3 } as const;

/** Remplace les lignes de données de la feuille « Espèces » ; rien d'autre du classeur ne change. */
export async function avecEspeces(
  octets: Uint8Array,
  especes: readonly EspeceFictive[],
): Promise<Uint8Array> {
  if (especes.length === 0) throw new Error('Un tableau Excel garde au moins une ligne.');
  const zip = await ouvrirClasseur(octets);
  const schema = lireSchemasTables(zip).find((s) => s.nom === 'TabEspeces');
  if (schema === undefined) throw new Error('TabEspeces absent du classeur.');

  const colonnes = schema.colonnes.map((c) => {
    const spec = tableV2('TabEspeces').colonnes.find((x) => x.entete === c.entete);
    if (spec === undefined) throw new Error(`Colonne hors SPEC_V2 : ${c.entete}.`);
    return { lettre: c.lettre, cle: spec.cle, format: spec.format };
  });

  const lignes = especes.map((e, i) => {
    const n = schema.premiereLigne + i;
    const cellules = colonnes.map(({ lettre, cle, format }) => {
      const v =
        cle === 'code'
          ? e.code
          : cle === 'espece'
            ? e.espece
            : (e.attributs?.[cle as CleAttribut] ?? null);
      const style = format === 'entier' || format === 'decimal' ? STYLES[format] : STYLES.texte;
      return cellule(`${lettre}${n}`, style, v);
    });
    return `<row r="${n}" spans="1:${colonnes.length}">${cellules.join('')}</row>`;
  });

  const derniere = schema.premiereLigne + especes.length - 1;
  const nouvelleRef = schema.ref.replace(/[0-9]+$/, String(derniere));
  const feuille = lireTexte(zip, schema.cheminFeuille)
    .replace(/(<dimension ref=")[^"]*(")/, `$1${nouvelleRef}$2`)
    .replace(/<sheetData>[\s\S]*<\/sheetData>/, (bloc) => {
      const entete = /<row r="1"[\s\S]*?<\/row>/.exec(bloc)?.[0];
      if (entete === undefined) throw new Error('Ligne d’en-tête introuvable.');
      return `<sheetData>${entete}${lignes.join('')}</sheetData>`;
    });
  const table = lireTexte(zip, schema.cheminTable).replaceAll(
    `ref="${schema.ref}"`,
    `ref="${nouvelleRef}"`,
  );

  return regenererClasseur(
    zip,
    new Map([
      [schema.cheminFeuille, feuille],
      [schema.cheminTable, table],
    ]),
  );
}
