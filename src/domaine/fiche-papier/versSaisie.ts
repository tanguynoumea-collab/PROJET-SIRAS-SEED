// Pont entre les champs lus sur le papier et la saisie à contrôler. L'app convertit, jamais Claude (D-06).
// Un champ absent de la réponse reçoit un indice illisible (04.3 D-05).
import { analyserDateFiche } from '../controles/datesFiche';
import { analyserMasse } from '../controles/masses';
import type { ChampSaisie, SaisieFiche } from '../controles/types';
import { serieVersDateUtc } from '../dates/serie';
import { semaineIso } from '../lot/semaineIso';
import type { NomChampPapier } from './gabarit';
import type { ChampLu, ChampsLus, Confiance } from './schemaLecture';

export interface IndiceChamp {
  confiance: Confiance;
  brut: string | null;
}

/** Zone du gabarit à montrer pour un champ de saisie (cadrage au toucher). */
export const ZONE_DU_CHAMP: Readonly<Record<ChampSaisie, NomChampPapier>> = {
  numeroLot: 'numero_lot',
  espece: 'espece',
  dateReception: 'date_reception',
  commune: 'commune',
  site: 'site',
  client: 'client',
  collecteur: 'collecteur',
  masseBrute: 'masse_brute',
  masseBruteUnite: 'masse_brute_unite',
  masseTriee: 'masse_triee',
  masseTrieeUnite: 'masse_triee_unite',
  nombreSacs: 'nombre_sacs',
  remarques: 'remarques',
  dateComptage: 'date_comptage',
  grainesParGramme: 'resultat_comptage',
  dateGermination: 'date_germination',
  tauxGermination: 'resultat_germination',
  lieuStockage: 'lieu_stockage',
};

/**
 * D-09 (phase 04.1, IA-001) : la confiance déclarée par Claude n'est pas calibrée. Ces champs restent à
 * vérifier quelle que soit la confiance, jusqu'à une mesure sur de vraies fiches (IA-004, backlog).
 * 07.1 D-11 : nombre de sacs et graines par gramme ajoutés (IA-101).
 */
export const CHAMPS_TOUJOURS_A_VERIFIER: readonly ChampSaisie[] = [
  'numeroLot',
  'masseBrute',
  'masseTriee',
  'nombreSacs',
  'grainesParGramme',
  'remarques',
  'lieuStockage',
];

const TEXTES: ReadonlyArray<readonly [NomChampPapier, ChampSaisie]> = [
  ['espece', 'espece'],
  ['client', 'client'],
  ['commune', 'commune'],
  ['site', 'site'],
  ['collecteur', 'collecteur'],
  ['remarques', 'remarques'],
  ['lieu_stockage', 'lieuStockage'],
];
const DATES: ReadonlyArray<readonly [NomChampPapier, ChampSaisie]> = [
  ['date_reception', 'dateReception'],
  ['date_comptage', 'dateComptage'],
  ['date_germination', 'dateGermination'],
];
const NOMBRES: ReadonlyArray<readonly [NomChampPapier, ChampSaisie]> = [
  ['nombre_sacs', 'nombreSacs'],
  ['resultat_comptage', 'grainesParGramme'],
  ['resultat_germination', 'tauxGermination'],
];
const MASSES: ReadonlyArray<
  readonly [NomChampPapier, ChampSaisie, NomChampPapier, ChampSaisie, 'masseBrute' | 'masseTriee']
> = [
  ['masse_brute', 'masseBrute', 'masse_brute_unite', 'masseBruteUnite', 'masseBrute'],
  ['masse_triee', 'masseTriee', 'masse_triee_unite', 'masseTrieeUnite', 'masseTriee'],
];

const plein = (s: string | null | undefined): s is string => (s ?? '').trim() !== '';
const nombre = (s: string): number | null =>
  /^[0-9]+([.,][0-9]+)?$/.test(s.trim()) ? Number(s.trim().replace(',', '.')) : null;

/**
 * Préfixe d'année imprimé devant les cases du numéro sur la fiche CANVA1 (`26 _ _ _ _`).
 * Il change avec l'année (27 en 2027…) : 2 chiffres quelconques seuls valent une case vide.
 */
const PREFIXE_SEUL = /^[0-9]{2}$/;

const nettoyerNumero = (s: string | null | undefined): string => (s ?? '').replace(/[ _-]/g, '');

/** Année ISO sur 2 chiffres (règle D-15) de la date de réception lue, si valeur et brut ne se contredisent pas. */
function anneeIsoReception(c: ChampLu | undefined): string | null {
  if (!lisible(c)) return null;
  const series = new Set<number>();
  for (const s of [c.valeur, c.brut]) {
    if (!plein(s)) continue;
    const serie = analyserDateFiche(s, 'dateReception').serie;
    if (serie !== null) series.add(serie);
  }
  if (series.size !== 1) return null;
  const [serie] = [...series];
  return String(semaineIso(serieVersDateUtc(serie!)).annee % 100).padStart(2, '0');
}

/** Préfixe imprimé effectivement lu : 2 chiffres seuls, ou les 2 premiers d'une lecture à 6 chiffres. */
function prefixeLu(c: ChampLu): string | null {
  for (const s of [c.valeur, c.brut]) {
    const net = nettoyerNumero(s);
    if (PREFIXE_SEUL.test(net) || /^[0-9]{6}$/.test(net)) return net.slice(0, 2);
  }
  return null;
}

/** 4 chiffres seuls : ce sont les cases écrites après le préfixe imprimé, complétées si on le connaît. */
function normaliserNumero(s: string, prefixe: string | null): string {
  return prefixe !== null && /^[0-9]{4}$/.test(s) ? prefixe + s : s;
}

/** Numéro réellement écrit (valeur, sinon brut), ou null si seul le préfixe imprimé apparaît. */
function numeroEcrit(c: ChampLu, prefixe: string | null): string | null {
  for (const s of [c.valeur, c.brut]) {
    const net = nettoyerNumero(s);
    if (net === '' || PREFIXE_SEUL.test(net)) continue;
    return /^[0-9]+$/.test(net) ? normaliserNumero(net, prefixe) : (s ?? '').trim();
  }
  return null;
}

function lisible(c: ChampLu | undefined): c is ChampLu {
  return c !== undefined && c.confiance !== 'illisible' && (plein(c.brut) || plein(c.valeur));
}

export function saisieDepuisLecture(champs: ChampsLus): {
  saisie: SaisieFiche;
  indices: Partial<Record<ChampSaisie, IndiceChamp>>;
} {
  const textes: Partial<Record<ChampSaisie, string>> = {};
  const indices: Partial<Record<ChampSaisie, IndiceChamp>> = {};

  const poser = (cible: ChampSaisie, c: ChampLu, texte: string, confiance: Confiance) => {
    textes[cible] = texte;
    indices[cible] = { confiance, brut: c.brut };
  };
  const illisible = (cible: ChampSaisie, c: ChampLu | undefined) => {
    if (c) indices[cible] = { confiance: 'illisible', brut: c.brut };
  };
  const rabattre = (conf: Confiance, ok: boolean): Confiance => (ok ? conf : 'a_verifier');

  const lot = champs.numero_lot;
  let origineNumero: SaisieFiche['origineNumero'] = 'propose';
  // Seul le préfixe imprimé (26, 27…), ou rien : case vide, le numéro sera proposé, sans indice d'erreur.
  // 4 chiffres seuls : année ISO de la réception (D-15), sinon préfixe imprimé lu, sinon laissés à vérifier.
  const prefixe = lot ? (anneeIsoReception(champs.date_reception) ?? prefixeLu(lot)) : null;
  const numero = lot ? numeroEcrit(lot, prefixe) : null;
  if (lisible(lot) && numero !== null) {
    const vu = nettoyerNumero(lot.valeur);
    const brut = nettoyerNumero(lot.brut);
    const accord =
      vu === '' || brut === '' || normaliserNumero(vu, prefixe) === normaliserNumero(brut, prefixe);
    const complet = /^[0-9]{6}$/.test(numero);
    poser('numeroLot', lot, numero, rabattre(lot.confiance, accord && complet));
    origineNumero = 'lu';
  } else if (numero !== null) illisible('numeroLot', lot);

  for (const [nom, cible] of TEXTES) {
    const c = champs[nom];
    if (lisible(c))
      poser(cible, c, (plein(c.valeur) ? c.valeur : (c.brut ?? '')).trim(), c.confiance);
    else illisible(cible, c);
  }

  for (const [nom, cible] of DATES) {
    const c = champs[nom];
    if (!lisible(c)) {
      illisible(cible, c);
      continue;
    }
    const serieBrut = plein(c.brut) ? analyserDateFiche(c.brut, 'dateReception').serie : null;
    const serieValeur = plein(c.valeur) ? analyserDateFiche(c.valeur, 'dateReception').serie : null;
    if (serieBrut !== null && serieBrut === serieValeur) {
      poser(cible, c, (c.valeur ?? '').trim(), c.confiance);
    } else {
      poser(cible, c, (plein(c.brut) ? c.brut : (c.valeur ?? '')).trim(), 'a_verifier');
    }
  }

  for (const [nom, cible] of NOMBRES) {
    const c = champs[nom];
    if (!lisible(c)) {
      illisible(cible, c);
      continue;
    }
    const nb = plein(c.brut) ? nombre(c.brut) : null;
    const nv = plein(c.valeur) ? nombre(c.valeur) : null;
    const texte = (plein(c.brut) ? c.brut : (c.valeur ?? '')).trim();
    poser(cible, c, texte, rabattre(c.confiance, nb !== null && nb === nv));
  }

  for (const [nomMasse, cibleMasse, nomUnite, cibleUnite, champ] of MASSES) {
    const unite = champs[nomUnite];
    let u: 'kg' | 'g' | undefined;
    if (lisible(unite)) {
      const v = (unite.valeur ?? unite.brut ?? '').trim().toLowerCase();
      if (v === 'kg' || v === 'g') {
        u = v;
        poser(cibleUnite, unite, v, unite.confiance);
      } else illisible(cibleUnite, unite);
    } else illisible(cibleUnite, unite);

    const c = champs[nomMasse];
    if (!lisible(c)) {
      illisible(cibleMasse, c);
      continue;
    }
    const texte = (plein(c.brut) ? c.brut : (c.valeur ?? '')).trim();
    let ok = false;
    if (u !== undefined && plein(c.brut) && plein(c.valeur)) {
      const relu = analyserMasse(c.brut, u, champ).grammes;
      const nv = nombre(c.valeur);
      const claude = nv === null ? null : Math.round(nv * (u === 'kg' ? 1000 : 1) * 100) / 100;
      ok = relu !== null && claude !== null && Math.abs(relu - claude) < 0.005;
    }
    poser(cibleMasse, c, texte, rabattre(c.confiance, ok));
  }

  // 04.3 D-05 (DS-04) : un champ absent de la réponse de Claude n'est jamais « sûr ».
  // Il reçoit un indice illisible (brut null) et passe parmi les champs à vérifier.
  for (const cible of Object.keys(ZONE_DU_CHAMP) as ChampSaisie[]) {
    if (champs[ZONE_DU_CHAMP[cible]] === undefined && indices[cible] === undefined) {
      indices[cible] = { confiance: 'illisible', brut: null };
    }
  }

  return { saisie: { textes, origineNumero, horsListe: [] }, indices };
}
