// Signature des exports SIRAS Seed : propriété personnalisée docProps/custom.xml portant
// une empreinte des seules valeurs saisies (lots, sorties, listes).
//
// Modèle de menace : dépôt public, aucune signature secrète. On écarte l'accident
// (mauvais fichier, fichier retouché, classeur d'un collègue), pas un attaquant.
import { classeurV1Vide } from '../modele/classeurV1Vide';
import type { Classeur } from '../modele/types';
import type { ClasseurV2 } from '../modele/typesV2';
import { aFullCalcOnLoad, poserFullCalc } from '../xlsx/fullCalc';
import { detecterFormat } from '../xlsx/format';
import { comparerParties } from '../xlsx/integrite';
import { lireClasseur } from '../xlsx/lecture';
import { lireClasseurV2 } from '../xlsx/lectureV2';
import { lireTexte, ouvrirClasseur, regenererClasseur, type ZipClasseur } from '../xlsx/zip';
import { sha256Hex } from './empreinte';

export const APP_SIGNATURE = 'siras-seed';
export const FORMAT_SIGNATURE = '1';
// Attention aux deux « SIRAS_FORMAT » : la propriété de docProps/custom.xml est le format de la
// SIGNATURE ('1' ou '2') ; le nom défini SIRAS_FORMAT de xl/workbook.xml est le format du CLASSEUR
// (« 2 »). Ils vivent dans deux parties différentes.
export const FORMAT_SIGNATURE_V2 = '2';

export interface Signature {
  app: string;
  format: string;
  exporteLe: string;
  empreinte: string;
}
export interface ResumeExport {
  lots: number;
  sorties: number;
  exporteLe: string;
  empreinte: string;
}
export type CodeRefus = 'pas_un_classeur' | 'non_signe' | 'format_inconnu' | 'modifie';
export type ResultatValidation =
  | {
      ok: true;
      octets: Uint8Array;
      format: 'v1' | 'v2';
      classeur: Classeur;
      classeurV2: ClasseurV2 | null;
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

function serialiserContenu(c: Classeur): string {
  const lots = c.lots.map((l) => ({
    ligne: l.ligne,
    numeroLot: l.numeroLot,
    espece: l.espece,
    dateReception: arrondi(l.dateReception),
    lieuCollecte: l.lieuCollecte,
    client: l.client,
    collecteur: l.collecteur,
    masseBruteG: arrondi(l.masseBruteG),
    masseTrieeG: arrondi(l.masseTrieeG),
    dateComptage: arrondi(l.dateComptage),
    grainesParGramme: arrondi(l.grainesParGramme),
    dateGermination: arrondi(l.dateGermination),
    tauxGermination: arrondi(l.tauxGermination),
    remarques: l.remarques,
  }));
  const sorties = c.sorties.map((s) => ({
    ligne: s.ligne,
    numeroLot: s.numeroLot,
    dateSortie: arrondi(s.dateSortie),
    poidsFourniG: arrondi(s.poidsFourniG),
    destination: s.destination,
    remarques: s.remarques,
  }));
  const listes = {
    especes: c.listes.especes.map((e) => ({ nomLatin: e.nomLatin, code: e.code })),
    sites: c.listes.sites,
    clients: c.listes.clients,
    collecteurs: c.listes.collecteurs,
    lieuxStockage: c.listes.lieuxStockage,
    destinations: c.listes.destinations,
  };
  return JSON.stringify({ lots, sorties, listes });
}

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

export async function empreinteContenu(classeur: Classeur): Promise<string> {
  return sha256Hex(new TextEncoder().encode(serialiserContenu(classeur)));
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
  if (format === 'inconnu') throw new Error('Signature : classeur ni v1 ni v2.');
  const empreinte =
    format === 'v2'
      ? empreinteContenuV2(await lireClasseurV2(octets))
      : empreinteContenu(await lireClasseur(octets));
  const existant = zip.parties.has(CHEMIN_CUSTOM) ? lireTexte(zip, CHEMIN_CUSTOM) : null;
  const custom = construireCustom(existant, [
    ['SIRAS_APP', APP_SIGNATURE],
    ['SIRAS_FORMAT', format === 'v2' ? FORMAT_SIGNATURE_V2 : FORMAT_SIGNATURE],
    ['SIRAS_EXPORTE_LE', exporteLe],
    ['SIRAS_EMPREINTE', await empreinte],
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
  let classeur: Classeur;
  let classeurV2: ClasseurV2 | null = null;
  try {
    if (format === 'v2') {
      classeurV2 = await lireClasseurV2(octets);
      classeur = classeurV1Vide();
    } else {
      classeur = await lireClasseur(octets);
    }
  } catch {
    return refus('pas_un_classeur');
  }
  const signature = lireSignature(zip);
  if (signature === null || signature.app !== APP_SIGNATURE) return refus('non_signe');
  const attendu = format === 'v2' ? FORMAT_SIGNATURE_V2 : FORMAT_SIGNATURE;
  if (signature.format !== attendu) return refus('format_inconnu');
  const empreinte =
    classeurV2 !== null ? await empreinteContenuV2(classeurV2) : await empreinteContenu(classeur);
  if (empreinte !== signature.empreinte) return refus('modifie');
  return {
    ok: true,
    octets: await assurerFullCalc(octets),
    format,
    classeur,
    classeurV2,
    resume: {
      lots: classeurV2 !== null ? classeurV2.lots.length : classeur.lots.length,
      // Nombre de mouvements en v2 ; renommage avec le texte du secours en phase 7.
      sorties: classeurV2 !== null ? classeurV2.mouvements.length : classeur.sorties.length,
      exporteLe: signature.exporteLe,
      empreinte,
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
