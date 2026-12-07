// Pont entre les champs lus sur le papier et la saisie à contrôler. L'app convertit, jamais Claude (D-06).
import { analyserDateFiche } from '../controles/datesFiche';
import { analyserMasse } from '../controles/masses';
import type { ChampSaisie, SaisieFiche } from '../controles/types';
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

/** Préfixe d'année imprimé devant les cases du numéro sur la fiche CANVA1 (`26 _ _ _ _`). */
export const PREFIXE_NUMERO_IMPRIME = '26';

const nettoyerNumero = (s: string | null | undefined): string => (s ?? '').replace(/[ _-]/g, '');

/** 4 chiffres seuls : ce sont les cases écrites après le « 26 » imprimé. */
function normaliserNumero(s: string): string {
  return /^[0-9]{4}$/.test(s) ? PREFIXE_NUMERO_IMPRIME + s : s;
}

/** Numéro réellement écrit (valeur, sinon brut), ou null si seul le « 26 » imprimé apparaît. */
function numeroEcrit(c: ChampLu): string | null {
  for (const s of [c.valeur, c.brut]) {
    const net = nettoyerNumero(s);
    if (net === '' || net === PREFIXE_NUMERO_IMPRIME) continue;
    return /^[0-9]+$/.test(net) ? normaliserNumero(net) : (s ?? '').trim();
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
  // Seul le « 26 » imprimé, ou rien : case vide, le numéro sera proposé, sans indice d'erreur.
  const numero = lot ? numeroEcrit(lot) : null;
  if (lisible(lot) && numero !== null) {
    const vu = nettoyerNumero(lot.valeur);
    const brut = nettoyerNumero(lot.brut);
    const accord = vu === '' || brut === '' || normaliserNumero(vu) === normaliserNumero(brut);
    poser('numeroLot', lot, numero, rabattre(lot.confiance, accord));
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

  return { saisie: { textes, origineNumero, horsListe: [] }, indices };
}
