// Empreinte de contenu d'un classeur (D-09) : valeurs et formules de chaque cellule, noms définis, tableaux.
// Indépendante des octets du zip (horodatages, ordre interne, styles, calcChain ignorés).
import { createHash } from 'node:crypto';
import { lireSchemasTables } from '../xlsx/schema';
import { lireTexte, ouvrirClasseur, type ZipClasseur } from '../xlsx/zip';

function decoder(texte: string): string {
  return texte.replace(/&(#x[0-9A-Fa-f]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_, e: string) => {
    switch (e) {
      case 'amp':
        return '&';
      case 'lt':
        return '<';
      case 'gt':
        return '>';
      case 'quot':
        return '"';
      case 'apos':
        return "'";
      default:
        return e.startsWith('#x')
          ? String.fromCodePoint(parseInt(e.slice(2), 16))
          : String.fromCodePoint(parseInt(e.slice(1), 10));
    }
  });
}

function attribut(balise: string, nom: string): string | undefined {
  const m = new RegExp(`(?:^|[ \\t\\r\\n])${nom}="([^"]*)"`).exec(balise);
  return m?.[1] === undefined ? undefined : decoder(m[1]);
}

/** Texte d'un bloc `<si>` ou `<is>` : concaténation des `<t>`, hors phonétique. */
function texteRiche(xml: string): string {
  const sansPhonetique = xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '');
  let sortie = '';
  for (const m of sansPhonetique.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t\s*\/>/g)) {
    sortie += decoder(m[1] ?? '');
  }
  return sortie;
}

function chaînesPartagees(zip: ZipClasseur): string[] {
  if (!zip.parties.has('xl/sharedStrings.xml')) return [];
  const xml = lireTexte(zip, 'xl/sharedStrings.xml');
  const sortie: string[] = [];
  for (const m of xml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\s*\/>/g)) {
    sortie.push(texteRiche(m[1] ?? ''));
  }
  return sortie;
}

function relationsClasseur(zip: ZipClasseur): Map<string, string> {
  const sortie = new Map<string, string>();
  const rels = lireTexte(zip, 'xl/_rels/workbook.xml.rels');
  for (const m of rels.matchAll(/<Relationship\s[^>]*?\/>/g)) {
    const id = attribut(m[0], 'Id');
    const cible = attribut(m[0], 'Target');
    if (id === undefined || cible === undefined) continue;
    sortie.set(id, cible.startsWith('/') ? cible.slice(1) : `xl/${cible}`);
  }
  return sortie;
}

export async function empreinteContenu(
  bytes: Uint8Array,
): Promise<{ sha256: string; cellules: number }> {
  const zip = await ouvrirClasseur(bytes);
  const chaines = chaînesPartagees(zip);
  const workbook = lireTexte(zip, 'xl/workbook.xml');
  const rels = relationsClasseur(zip);
  const lignes: string[] = [];
  let cellules = 0;

  for (const m of workbook.matchAll(/<sheet\s[^>]*?\/>/g)) {
    const nom = attribut(m[0], 'name');
    const rid = attribut(m[0], 'r:id');
    if (nom === undefined || rid === undefined) continue;
    const chemin = rels.get(rid);
    if (chemin === undefined || !zip.parties.has(chemin)) continue;
    const feuille = lireTexte(zip, chemin);
    for (const c of feuille.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const contenu = c[2];
      if (contenu === undefined) continue;
      const ref = attribut(c[1] ?? '', 'r');
      const type = attribut(c[1] ?? '', 't') ?? 'n';
      if (ref === undefined) continue;
      const f = /<f(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/f>)/.exec(contenu);
      const formule =
        f === null
          ? ''
          : f[2] !== undefined && f[2] !== ''
            ? decoder(f[2])
            : `@${attribut(f[1] ?? '', 'si') ?? ''}`;
      const v = /<v>([\s\S]*?)<\/v>/.exec(contenu);
      let valeur = v?.[1] === undefined ? '' : decoder(v[1]);
      if (type === 's') valeur = chaines[Number(valeur)] ?? '';
      else if (type === 'inlineStr') {
        const is = /<is>([\s\S]*?)<\/is>/.exec(contenu);
        valeur = is?.[1] === undefined ? '' : texteRiche(is[1]);
      }
      if (formule === '' && valeur === '') continue;
      cellules++;
      lignes.push(
        `${nom}!${ref}|${type === 's' || type === 'inlineStr' ? 'str' : type}|${formule}|${valeur}`,
      );
    }
  }

  const noms: string[] = [];
  for (const m of workbook.matchAll(/<definedName\s([^>]*)>([\s\S]*?)<\/definedName>/g)) {
    const nom = attribut(m[1] ?? '', 'name') ?? '';
    const local = attribut(m[1] ?? '', 'localSheetId') ?? '';
    noms.push(`#nom:${nom}|${local}=${decoder(m[2] ?? '')}`);
  }
  noms.sort();
  const tableaux = lireSchemasTables(zip)
    .map((t) => `#table:${t.nom}:${t.ref}:${t.colonnes.map((x) => x.entete).join('|')}`)
    .sort();

  const sha256 = createHash('sha256')
    .update([...lignes, ...noms, ...tableaux].join('\n'), 'utf8')
    .digest('hex');
  return { sha256, cellules };
}
