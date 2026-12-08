// Listes et référentiels du plan v2 (D-13, D-16, LOT-04, LIST-02) ; découpage du lieu et du client v1.
import { colonnesSaisie, tableV2 } from '../modele/colonnesV2';
import type { Classeur } from '../modele/types';
import type { ValeurPlan } from './planV2';
import type { LigneTable } from './types';
import { lire } from './types';

export type RegleLieu = 'parentheses' | 'commune_seule' | 'decision' | 'vide';

export interface LieuDecoupe {
  commune: string | null;
  site: string | null;
  regle: RegleLieu;
}

const LIEU_PARENTHESES = /^(.+?)\s*\((.+)\)\s*$/;

export function decouperLieu(
  valeur: string | null,
  lieuxDecides: ReadonlyMap<string, { commune: string; site: string | null }>,
): LieuDecoupe {
  if (valeur === null || valeur.trim() === '') return { commune: null, site: null, regle: 'vide' };
  const decide = lieuxDecides.get(valeur);
  if (decide !== undefined) {
    return { commune: decide.commune, site: decide.site, regle: 'decision' };
  }
  const m = LIEU_PARENTHESES.exec(valeur);
  if (m !== null) {
    const commune = m[1]!.trim();
    const site = m[2]!.trim();
    if (commune !== '' && site !== '') return { commune, site, regle: 'parentheses' };
  }
  return { commune: valeur.trim(), site: null, regle: 'commune_seule' };
}

// Même expression que le détecteur d'anomalies du client combiné.
const CLIENT_COMBINE = /\/|\+|,|\set\s|&/i;

export function scinderClient(client: string | null): {
  client: string | null;
  second: string | null;
} {
  if (client === null) return { client: null, second: null };
  const m = CLIENT_COMBINE.exec(client);
  if (m === null) return { client, second: null };
  const premier = client.slice(0, m.index).trim();
  const second = client.slice(m.index + m[0].length).trim();
  if (premier === '' || second === '') return { client, second: null };
  return { client: premier, second };
}

export interface DonneesListe {
  lignes: number;
  preformatees: number;
  colonnes: Record<string, ValeurPlan[]>;
}

/** Dédoublonnage sans casse ; la première forme est gardée ; vides ignorés. */
function uniques(valeurs: readonly (string | null)[]): string[] {
  const vus = new Set<string>();
  const sortie: string[] = [];
  for (const v of valeurs) {
    if (v === null || v.trim() === '') continue;
    const cle = v.toLowerCase();
    if (vus.has(cle)) continue;
    vus.add(cle);
    sortie.push(v);
  }
  return sortie;
}

function table(nom: string, lignes: readonly Record<string, ValeurPlan>[]): DonneesListe {
  const colonnes: Record<string, ValeurPlan[]> = {};
  for (const c of colonnesSaisie(tableV2(nom))) {
    colonnes[c.entete] = lignes.map((l) => l[c.entete] ?? null);
  }
  return { lignes: lignes.length, preformatees: Math.max(1, lignes.length), colonnes };
}

function uneColonne(nom: string, valeurs: readonly string[]): DonneesListe {
  const entete = colonnesSaisie(tableV2(nom))[0]!.entete;
  return table(
    nom,
    valeurs.map((v) => ({ [entete]: v })),
  );
}

/**
 * `lieux` : commune et site découpés de chaque lot, dans l'ordre des lots ; `lots` : lignes TabStock.
 * La liste v1 des sites est découpée par la règle des parenthèses (sans décision).
 */
export function construireListes(
  classeur: Classeur,
  lieux: readonly { commune: string | null; site: string | null }[],
  lots: readonly LigneTable[],
  lieuxDecides: ReadonlyMap<string, { commune: string; site: string | null }> = new Map(),
): Record<string, DonneesListe> {
  const decoupes = [...classeur.listes.sites.map((s) => decouperLieu(s, lieuxDecides)), ...lieux];
  const communes = uniques(decoupes.map((d) => d.commune));
  const vusSites = new Set<string>();
  const sites: LigneTable[] = [];
  const teteSites = colonnesSaisie(tableV2('TabSites'));
  for (const d of decoupes) {
    if (d.site === null || d.commune === null) continue;
    const cle = `${d.commune.toLowerCase()}|${d.site.toLowerCase()}`;
    if (vusSites.has(cle)) continue;
    vusSites.add(cle);
    const ligne: LigneTable = {};
    for (const c of teteSites) ligne[c.entete] = null;
    ligne[teteSites.find((c) => c.cle === 'commune')!.entete] = d.commune;
    ligne[teteSites.find((c) => c.cle === 'site')!.entete] = d.site;
    sites.push(ligne);
  }
  const especes: LigneTable[] = classeur.listes.especes.map((e) => {
    const ligne: LigneTable = {};
    for (const c of colonnesSaisie(tableV2('TabEspeces'))) {
      ligne[c.entete] = c.cle === 'code' ? e.code : c.cle === 'espece' ? e.nomLatin : null;
    }
    return ligne;
  });
  const deLots = (cle: string): (string | null)[] =>
    lots.map((l) => {
      const v = lire(l, 'TabStock', cle);
      return typeof v === 'string' ? v : null;
    });
  const fixes = (nom: string): DonneesListe => uneColonne(nom, tableV2(nom).valeursFixes ?? []);
  return {
    TabEspeces: table('TabEspeces', especes),
    TabSites: table('TabSites', sites),
    TabCommunes: uneColonne('TabCommunes', communes),
    TabClients: uneColonne(
      'TabClients',
      uniques([...classeur.listes.clients, ...deLots('client')]),
    ),
    TabCollecteurs: uneColonne(
      'TabCollecteurs',
      uniques([...classeur.listes.collecteurs, ...deLots('collecteur')]),
    ),
    TabLieuxStockage: uneColonne('TabLieuxStockage', uniques(classeur.listes.lieuxStockage)),
    TabDestinations: uneColonne('TabDestinations', uniques(classeur.listes.destinations)),
    TabTypesMouvement: fixes('TabTypesMouvement'),
    TabPorteSur: fixes('TabPorteSur'),
    TabClotures: fixes('TabClotures'),
    TabMotifs: fixes('TabMotifs'),
    TabTypesTest: fixes('TabTypesTest'),
  };
}
