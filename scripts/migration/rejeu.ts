// Rejeu de la migration sur l'inventaire à jour (APP-09) : module pur, sans effet à l'import ni écriture.
// La commande `rejouer-inventaire.ts` s'en sert ; les tests injectent un exécuteur factice.
import { isAbsolute, relative, resolve } from 'node:path';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';
import { detecterFormat } from '../../src/domaine/xlsx/format';
import { lireTexte, ouvrirClasseur } from '../../src/domaine/xlsx/zip';

export const CHEMINS_REJEU = {
  preparation: 'donnees/prepare/inventaire',
  migration: 'donnees/migration/inventaire',
  rejeu: 'donnees/migration/inventaire/rejeu',
  decisions: 'donnees/migration/decisions.json',
  nomV2: 'Stock_graines_v2.xlsx',
  nomV1: 'Stock_graines_base_v1.xlsx',
} as const;

/** Références des tests réels (base du 15 octobre) : aucune sortie du rejeu ne doit les recouvrir. */
export const REFERENCES_PROTEGEES: readonly string[] = [
  'donnees/prepare/Stock_graines_base_v1.xlsx',
  'donnees/migration/Stock_graines_v2.xlsx',
  'donnees/migration/controle.json',
  'donnees/migration/plan.json',
];

export interface PreflightInventaire {
  ok: boolean;
  format: 'v1' | 'v2' | 'inconnu' | 'illisible';
  motifs: string[];
  alertes: string[];
  comptes: { lots: number; sorties: number; premiereLigneLibreStock: number | null } | null;
}

const BORNES = ['$2994', '$622', '$615'] as const;

/** Contrôle l'inventaire avant tout rejeu. Rend des comptes et des bornes, jamais une valeur de cellule. */
export async function preflightInventaire(octets: Uint8Array): Promise<PreflightInventaire> {
  let zip;
  try {
    zip = await ouvrirClasseur(octets);
  } catch {
    return {
      ok: false,
      format: 'illisible',
      motifs: ["Ce fichier n'est pas un classeur Excel lisible."],
      alertes: [],
      comptes: null,
    };
  }
  let format: 'v1' | 'v2' | 'inconnu';
  try {
    format = detecterFormat(zip);
  } catch {
    return {
      ok: false,
      format: 'illisible',
      motifs: ["Ce fichier n'est pas un classeur Excel lisible."],
      alertes: [],
      comptes: null,
    };
  }
  if (format !== 'v1') {
    return {
      ok: false,
      format,
      motifs: ["Ce fichier n'est pas au format 1 attendu pour un inventaire."],
      alertes: [],
      comptes: null,
    };
  }
  const classeur = await lireClasseur(octets);
  const xml = [...zip.parties.keys()]
    .filter((c) => /^xl\/worksheets\/[^/]+\.xml$/.test(c))
    .map((c) => lireTexte(zip, c))
    .join('\n');
  const alertes = BORNES.filter((b) => !xml.includes(b)).map(
    (b) => `La borne ${b} n'apparaît pas : preparer-base.ps1 ne l'étendra pas.`,
  );
  return {
    ok: true,
    format: 'v1',
    motifs: [],
    alertes,
    comptes: {
      lots: classeur.lots.length,
      sorties: classeur.sorties.length,
      premiereLigneLibreStock: classeur.premiereLigneLibre.stock,
    },
  };
}

export interface EtapeRejeu {
  nom: string;
  commande: string;
  arguments: string[];
  sortie: string;
}

type Chemins = {
  readonly [K in keyof typeof CHEMINS_REJEU]: string;
};

const POWERSHELL = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'];

function cle(chemin: string): string {
  return process.platform === 'win32' ? chemin.toLowerCase() : chemin;
}

/** Vrai si `chemin` (résolu) est égal à la référence, ou, avec `parent`, contient la référence. */
function touche(racine: string, chemin: string, ref: string, parent: boolean): boolean {
  const c = cle(resolve(racine, chemin));
  const r = cle(resolve(racine, ref));
  if (c === r) return true;
  if (!parent) return false;
  const rel = relative(c, r);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

/** Référence protégée recouverte par `chemin` (égal, ou dossier qui la contient), ou null. Chemins résolus. */
export function recouvreReference(
  racine: string,
  chemin: string,
  references: readonly string[] = REFERENCES_PROTEGEES,
): string | null {
  return references.find((ref) => touche(racine, chemin, ref, true)) ?? null;
}

/** Référence protégée égale à `chemin` une fois résolu (pour les arguments), ou null. */
function egaleReference(racine: string, chemin: string): string | null {
  return REFERENCES_PROTEGEES.find((ref) => touche(racine, chemin, ref, false)) ?? null;
}

/** Les sept étapes du rejeu, avec des sorties toujours sous les dossiers `inventaire/`. */
export function etapesRejeu(
  c: Chemins = CHEMINS_REJEU,
  inventaire: string,
  racine: string = process.cwd(),
): EtapeRejeu[] {
  const v1 = `${c.preparation}/${c.nomV1}`;
  const v2 = `${c.migration}/${c.nomV2}`;
  const migrer = (sortie: string, plus: string[]): string[] => [
    'tsx',
    'scripts/migration/migrer.ts',
    '--source',
    v1,
    '--decisions',
    c.decisions,
    '--sortie',
    sortie,
    '--nom',
    c.nomV2,
    ...plus,
  ];
  const etapes: EtapeRejeu[] = [
    {
      nom: 'preparation',
      commande: 'powershell',
      arguments: [
        ...POWERSHELL,
        'scripts/base/preparer-base.ps1',
        '-Source',
        inventaire,
        '-Cible',
        v1,
        '-Journal',
        `${c.preparation}/preparer-base.json`,
      ],
      sortie: c.preparation,
    },
    {
      nom: 'anomalies',
      commande: 'npx',
      arguments: [
        'tsx',
        'scripts/base/rapport-anomalies.ts',
        '--source',
        v1,
        '--sortie',
        c.preparation,
      ],
      sortie: c.preparation,
    },
    {
      nom: 'plan-seul',
      commande: 'npx',
      arguments: migrer(c.migration, ['--plan-seulement']),
      sortie: c.migration,
    },
    { nom: 'migration', commande: 'npx', arguments: migrer(c.migration, []), sortie: c.migration },
    {
      nom: 'porte-com',
      commande: 'powershell',
      arguments: [
        ...POWERSHELL,
        'scripts/migration/verifier-v2-com.ps1',
        '-Classeur',
        v2,
        '-Plan',
        `${c.migration}/plan.json`,
        '-Journal',
        `${c.migration}/verifier-com.json`,
      ],
      sortie: c.migration,
    },
    { nom: 'rejeu', commande: 'npx', arguments: migrer(c.rejeu, []), sortie: c.rejeu },
    {
      nom: 'transmission',
      commande: 'npx',
      arguments: ['tsx', 'scripts/base/preparer-transmission.ts', v2],
      sortie: 'donnees/prepare/transmission',
    },
  ];
  for (const e of etapes) {
    if (recouvreReference(racine, e.sortie) !== null) {
      throw new Error(`Sortie refusée : ${e.sortie} recouvre une référence protégée.`);
    }
  }
  for (const e of etapes) {
    for (const a of e.arguments) {
      if (/[/\\]/.test(a) && egaleReference(racine, a) !== null) {
        throw new Error(`Argument refusé : ${a} est une référence protégée.`);
      }
    }
  }
  return etapes;
}

export interface ResultatRejeu {
  code: number;
  arreteA: string | null;
  etapes: { nom: string; code: number }[];
}

/** Exécute les étapes dans l'ordre et s'arrête au premier code non nul, rendu tel quel. */
export function executerRejeu(
  etapes: readonly EtapeRejeu[],
  executer: (e: EtapeRejeu) => { code: number; sortie: string },
  journal: (ligne: string) => void,
): ResultatRejeu {
  const faites: { nom: string; code: number }[] = [];
  for (const e of etapes) {
    journal(`== ${e.nom} ==`);
    const r = executer(e);
    for (const ligne of r.sortie.split(/\r?\n/)) {
      if (ligne !== '') journal(ligne);
    }
    faites.push({ nom: e.nom, code: r.code });
    journal(`-- ${e.nom} : code ${String(r.code)}`);
    if (r.code !== 0) return { code: r.code, arreteA: e.nom, etapes: faites };
  }
  return { code: 0, arreteA: null, etapes: faites };
}

interface ControleRejeu {
  condensatPlan: string;
  empreinteContenu: string;
}

/** Motifs d'écart entre la migration et son rejeu ; vide = rejeu identique. */
export function comparerRejeu(a: ControleRejeu, b: ControleRejeu): string[] {
  const motifs: string[] = [];
  if (a.condensatPlan !== b.condensatPlan) motifs.push('Le condensat du plan diffère au rejeu.');
  if (a.empreinteContenu !== b.empreinteContenu) {
    motifs.push("L'empreinte de contenu diffère au rejeu.");
  }
  return motifs;
}

export interface EntreeDecisionRejeu {
  ecarts: readonly string[];
  inventaireInchange: boolean;
}

/** Décision finale du rejeu : 0 si aucun écart et inventaire intact, sinon 1, avec les messages à afficher. */
export function decisionRejeu(e: EntreeDecisionRejeu): { code: 0 | 1; messages: string[] } {
  const messages = e.ecarts.map((x) => `Écart au rejeu : ${x}`);
  if (!e.inventaireInchange) messages.push("L'inventaire a été modifié : échec.");
  return { code: messages.length === 0 ? 0 : 1, messages };
}
