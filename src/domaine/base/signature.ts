// Signature des exports SIRAS Seed : propriété personnalisée docProps/custom.xml portant
// une empreinte des seules valeurs saisies (lots, mouvements, listes).
//
// Deux empreintes : SIRAS_EMPREINTE est gelée (exports de la v0.2.0, qui doit aussi accepter les
// nôtres) ; les attributs des espèces sont signés à part, dans SIRAS_EMPREINTE_ESPECES, que la
// v0.2.0 ignore et dont l'absence est acceptée.
//
// Modèle de menace : dépôt public, aucune signature secrète. On écarte l'accident
// (mauvais fichier, fichier retouché, classeur d'un collègue), pas un attaquant.
import { compterEspecesRenseignees } from '../especes/attributs';
import type { Attribut, ClasseurV2 } from '../modele/typesV2';
import { aFullCalcOnLoad, poserFullCalc } from '../xlsx/fullCalc';
import { detecterFormat } from '../xlsx/format';
import { comparerParties } from '../xlsx/integrite';
import { lireClasseurV2 } from '../xlsx/lectureV2';
import { lireTexte, ouvrirClasseur, regenererClasseur, type ZipClasseur } from '../xlsx/zip';
import { sha256Hex } from './empreinte';

export const APP_SIGNATURE = 'siras-seed';
// Attention aux deux « SIRAS_FORMAT » : la propriété de docProps/custom.xml est le format de la
// SIGNATURE ('1' ou '2') ; le nom défini SIRAS_FORMAT de xl/workbook.xml est le format du CLASSEUR
// (« 2 »). Ils vivent dans deux parties différentes.
export const FORMAT_SIGNATURE = '2';

export interface Signature {
  app: string;
  format: string;
  exporteLe: string;
  empreinte: string;
  /** `null` si la propriété est absente (export de la v0.2.0). */
  empreinteEspeces: string | null;
}
export interface ResumeExport {
  lots: number;
  mouvements: number;
  exporteLe: string;
  empreinte: string;
  especesRenseignees: number;
}
export type CodeRefus = 'pas_un_classeur' | 'non_signe' | 'format_inconnu' | 'modifie';
export type ResultatValidation =
  | {
      ok: true;
      octets: Uint8Array;
      classeurV2: ClasseurV2;
      resume: ResumeExport;
    }
  | { ok: false; code: CodeRefus; message: string };

export const MESSAGES_REFUS: Record<CodeRefus, string> = {
  pas_un_classeur: "Ce fichier n'est pas un classeur Excel lisible.",
  non_signe: "Ce fichier n'a pas été exporté par SIRAS Seed.",
  format_inconnu: "Ce fichier vient d'une version de SIRAS Seed que cette app ne connaît pas.",
  modifie: 'Ce fichier a été modifié depuis son export : il ne peut pas servir de secours.',
};

const CHEMIN_CUSTOM = 'docProps/custom.xml';
const CHEMIN_TYPES = '[Content_Types].xml';
const CHEMIN_RELS = '_rels/.rels';
const CHEMIN_WORKBOOK = 'xl/workbook.xml';
const TYPE_CUSTOM = 'application/vnd.openxmlformats-officedocument.custom-properties+xml';
const REL_CUSTOM =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties';
const FMTID = '{D5CDD505-2E9C-101B-9397-08002B2CF9AE}';
const NS_CUSTOM = 'http://schemas.openxmlformats.org/officeDocument/2006/custom-properties';
const NS_VT = 'http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes';

const arrondi = (n: number | null): number | null =>
  n === null ? null : Number(n.toPrecision(12));

function serialiserContenuV2(c: ClasseurV2): string {
  const num = (n: number | null): number | null => arrondi(n);
  const lots = c.lots.map((l) => ({
    ligne: l.ligne,
    identifiant: l.identifiant,
    numeroLot: l.numeroLot,
    espece: l.espece,
    dateReception: num(l.dateReception),
    commune: l.commune,
    site: l.site,
    client: l.client,
    secondClient: l.secondClient,
    collecteur: l.collecteur,
    masseBruteG: num(l.masseBruteG),
    masseTrieeG: num(l.masseTrieeG),
    dateTri: num(l.dateTri),
    nombreSacs: num(l.nombreSacs),
    lieuStockage: l.lieuStockage,
    ancienNumero: l.ancienNumero,
    cloture: l.cloture,
    motifCloture: l.motifCloture,
    fusionneDans: l.fusionneDans,
    dateCloture: num(l.dateCloture),
    clotureAnnulee: num(l.clotureAnnulee),
    remarques: l.remarques,
  }));
  const mouvements = c.mouvements.map((m) => ({
    ligne: m.ligne,
    identifiant: m.identifiant,
    date: num(m.date),
    typeMouvement: m.typeMouvement,
    porteSur: m.porteSur,
    masseG: num(m.masseG),
    destination: m.destination,
    remarques: m.remarques,
    numeroLotV1: m.numeroLotV1,
  }));
  const tests = c.tests.map((t) => ({
    ligne: t.ligne,
    identifiant: t.identifiant,
    date: num(t.date),
    type: t.type,
    grainesParGramme: num(t.grainesParGramme),
    tauxGermination: num(t.tauxGermination),
    source: t.source,
    remarques: t.remarques,
  }));
  return JSON.stringify({ lots, mouvements, tests, listes: c.listes });
}

export async function empreinteContenuV2(classeur: ClasseurV2): Promise<string> {
  return sha256Hex(new TextEncoder().encode(serialiserContenuV2(classeur)));
}

function valeurSignee<T>(a: Attribut<T>): T | null | { illisible: string } {
  if (a.etat === 'renseigne') return a.valeur;
  return a.etat === 'illisible' ? { illisible: a.texte } : null;
}

export async function empreinteEspeces(c: ClasseurV2): Promise<string> {
  const nombre = (a: Attribut<number>) =>
    valeurSignee(a.etat === 'renseigne' ? { ...a, valeur: arrondi(a.valeur) } : a);
  const especes = c.attributsEspeces.map((e) => ({
    ligne: e.ligne,
    code: e.code,
    espece: e.espece,
    famille: valeurSignee(e.famille),
    port: valeurSignee(e.port),
    endemisme: valeurSignee(e.endemisme),
    milieu: valeurSignee(e.milieu),
    typeGraine: valeurSignee(e.typeGraine),
    dureeConservation: nombre(e.dureeConservation),
    seuilMinimal: nombre(e.seuilMinimal),
  }));
  return sha256Hex(new TextEncoder().encode(JSON.stringify(especes)));
}

const echapper = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const desechapper = (s: string): string =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');

const RE_PROPRIETE =
  /<property\b[^>]*\bname="(SIRAS_[A-Z_]+)"[^>]*>\s*<vt:lpwstr>([^<]*)<\/vt:lpwstr>/g;

export function lireSignature(zip: ZipClasseur): Signature | null {
  const octets = zip.parties.get(CHEMIN_CUSTOM);
  if (octets === undefined) return null;
  const xml = new TextDecoder('utf-8').decode(octets);
  const valeurs = new Map<string, string>();
  for (const m of xml.matchAll(RE_PROPRIETE)) {
    valeurs.set(m[1] ?? '', desechapper(m[2] ?? ''));
  }
  const app = valeurs.get('SIRAS_APP');
  if (app === undefined) return null;
  return {
    app,
    format: valeurs.get('SIRAS_FORMAT') ?? '',
    exporteLe: valeurs.get('SIRAS_EXPORTE_LE') ?? '',
    empreinte: valeurs.get('SIRAS_EMPREINTE') ?? '',
    empreinteEspeces: valeurs.get('SIRAS_EMPREINTE_ESPECES') ?? null,
  };
}

function propriete(pid: number, nom: string, valeur: string): string {
  return `<property fmtid="${FMTID}" pid="${pid}" name="${nom}"><vt:lpwstr>${echapper(valeur)}</vt:lpwstr></property>`;
}

function construireCustom(existant: string | null, valeurs: [string, string][]): string {
  let autres = '';
  let pidMax = 1;
  if (existant !== null) {
    for (const m of existant.matchAll(/<property\b[^>]*>[\s\S]*?<\/property>/g)) {
      const pid = /\bpid="([0-9]+)"/.exec(m[0]);
      if (pid !== null) pidMax = Math.max(pidMax, Number(pid[1]));
      if (!/\bname="SIRAS_[A-Z_]+"/.test(m[0])) autres += m[0];
    }
  }
  const siras = valeurs.map(([nom, val], i) => propriete(pidMax + 1 + i, nom, val)).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="${NS_CUSTOM}" xmlns:vt="${NS_VT}">${autres}${siras}</Properties>`;
}

export async function signerClasseur(octets: Uint8Array, exporteLe: string): Promise<Uint8Array> {
  const zip = await ouvrirClasseur(octets);
  const format = detecterFormat(zip);
  if (format !== 'v2') throw new Error('Signature : seul le format 2 est signé.');
  const classeur = await lireClasseurV2(octets);
  const existant = zip.parties.has(CHEMIN_CUSTOM) ? lireTexte(zip, CHEMIN_CUSTOM) : null;
  const custom = construireCustom(existant, [
    ['SIRAS_APP', APP_SIGNATURE],
    ['SIRAS_FORMAT', FORMAT_SIGNATURE],
    ['SIRAS_EXPORTE_LE', exporteLe],
    ['SIRAS_EMPREINTE', await empreinteContenuV2(classeur)],
    ['SIRAS_EMPREINTE_ESPECES', await empreinteEspeces(classeur)],
  ]);

  let types = lireTexte(zip, CHEMIN_TYPES);
  if (!types.includes('PartName="/docProps/custom.xml"')) {
    types = types.replace(
      '</Types>',
      `<Override PartName="/docProps/custom.xml" ContentType="${TYPE_CUSTOM}"/></Types>`,
    );
  }
  let rels = lireTexte(zip, CHEMIN_RELS);
  if (!rels.includes(`relationships/custom-properties"`)) {
    let n = 1;
    while (rels.includes(`Id="rIdSiras${n}"`)) n++;
    rels = rels.replace(
      '</Relationships>',
      `<Relationship Id="rIdSiras${n}" Type="${REL_CUSTOM}" Target="docProps/custom.xml"/></Relationships>`,
    );
  }
  const workbook = poserFullCalc(lireTexte(zip, CHEMIN_WORKBOOK));

  const sortie = await regenererClasseur(
    zip,
    new Map<string, string>([
      [CHEMIN_CUSTOM, custom],
      [CHEMIN_TYPES, types],
      [CHEMIN_RELS, rels],
      [CHEMIN_WORKBOOK, workbook],
    ]),
  );
  const diff = comparerParties(zip, await ouvrirClasseur(sortie));
  const permises = new Set([CHEMIN_TYPES, CHEMIN_RELS, CHEMIN_WORKBOOK, CHEMIN_CUSTOM]);
  const inattendues = [...diff.modifiees, ...diff.manquantes, ...diff.ajoutees].filter(
    (p) => !permises.has(p),
  );
  if (inattendues.length > 0) {
    throw new Error(`Signature : une partie inattendue a changé : ${inattendues.join(', ')}`);
  }
  return sortie;
}

export async function assurerFullCalc(octets: Uint8Array): Promise<Uint8Array> {
  const zip = await ouvrirClasseur(octets);
  const xml = lireTexte(zip, CHEMIN_WORKBOOK);
  if (aFullCalcOnLoad(xml)) return octets;
  const sortie = await regenererClasseur(zip, new Map([[CHEMIN_WORKBOOK, poserFullCalc(xml)]]));
  const diff = comparerParties(zip, await ouvrirClasseur(sortie));
  const attendu = JSON.stringify({ modifiees: [CHEMIN_WORKBOOK], ajoutees: [], manquantes: [] });
  if (JSON.stringify(diff) !== attendu) {
    throw new Error(`Seul ${CHEMIN_WORKBOOK} devait changer : ${JSON.stringify(diff)}`);
  }
  return sortie;
}

const refus = (code: CodeRefus): ResultatValidation => ({
  ok: false,
  code,
  message: MESSAGES_REFUS[code],
});

export async function validerExportSiras(octets: Uint8Array): Promise<ResultatValidation> {
  let zip: ZipClasseur;
  try {
    zip = await ouvrirClasseur(octets);
  } catch {
    return refus('pas_un_classeur');
  }
  const format = detecterFormat(zip);
  if (format === 'inconnu') return refus('pas_un_classeur');
  // D-09 : un classeur au format 1 ne sert plus (ni base, ni annexe, ni secours).
  if (format === 'v1') return refus('format_inconnu');
  let classeurV2: ClasseurV2;
  try {
    classeurV2 = await lireClasseurV2(octets);
  } catch {
    return refus('pas_un_classeur');
  }
  const signature = lireSignature(zip);
  if (signature === null || signature.app !== APP_SIGNATURE) return refus('non_signe');
  if (signature.format !== FORMAT_SIGNATURE) return refus('format_inconnu');
  const empreinte = await empreinteContenuV2(classeurV2);
  if (empreinte !== signature.empreinte) return refus('modifie');
  if (
    signature.empreinteEspeces !== null &&
    signature.empreinteEspeces !== (await empreinteEspeces(classeurV2))
  ) {
    return refus('modifie');
  }
  return {
    ok: true,
    octets: await assurerFullCalc(octets),
    classeurV2,
    resume: {
      lots: classeurV2.lots.length,
      // Nombre de mouvements ; renommage avec le texte du secours en phase 7.
      mouvements: classeurV2.mouvements.length,
      exporteLe: signature.exporteLe,
      empreinte,
      especesRenseignees: compterEspecesRenseignees(classeurV2.attributsEspeces),
    },
  };
}

/** `Stock_graines_AAAA-MM-JJ.xlsx`, date LOCALE. */
export function nomExport(maintenant: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `Stock_graines_${maintenant.getFullYear()}-${p(maintenant.getMonth() + 1)}-${p(maintenant.getDate())}.xlsx`;
}

export async function preparerExport(
  octets: Uint8Array,
  maintenant: Date,
): Promise<{ octets: Uint8Array; nom: string }> {
  return {
    octets: await signerClasseur(octets, maintenant.toISOString()),
    nom: nomExport(maintenant),
  };
}
