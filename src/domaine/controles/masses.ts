// Masses de la fiche : analyse par chaîne (jamais parseFloat direct), kg vers g exact, grammes stockés.
import type { Probleme } from './types';

export const MASSE_ELEVEE_G = 200_000;

export interface ResultatMasse {
  grammes: number | null;
  problemes: Probleme[];
}

type ChampMasse = 'masseBrute' | 'masseTriee';

const NOM_CHAMP: Record<ChampMasse, string> = {
  masseBrute: 'masse brute',
  masseTriee: 'masse triée',
};

const fmt = (n: number): string => String(n).replace('.', ',');

/** Arrondi à 2 décimales, sans dérive flottante visible. */
const arrondir2 = (x: number): number => Math.round(x * 100) / 100;

/**
 * Analyse « 1,25 », « 1.005 », « 1 250 », « 1250 g ». L'unité vient de la case cochée,
 * à défaut d'une unité écrite dans le texte. Sans unité : erreur bloquante.
 */
export function analyserMasse(
  brut: string,
  unite: string | undefined,
  champ: ChampMasse = 'masseBrute',
): ResultatMasse {
  const nom = NOM_CHAMP[champ];
  const texte = brut.replace(/[\s\u00a0\u202f]/g, '').toLowerCase();
  if (texte === '') return { grammes: null, problemes: [] };

  const ecrite = /(kg|g)$/.exec(texte);
  let nombre = ecrite ? texte.slice(0, texte.length - ecrite[1]!.length) : texte;
  const uniteRetenue = unite === 'kg' || unite === 'g' ? unite : ecrite ? ecrite[1] : undefined;

  const negatif = nombre.startsWith('-');
  if (negatif) nombre = nombre.slice(1);
  if (!/^[0-9]+([.,][0-9]+)?$/.test(nombre)) {
    return {
      grammes: null,
      problemes: [
        {
          champ,
          gravite: 'erreur',
          code: 'masse_illisible',
          message: `La ${nom} « ${brut.trim()} » n'est pas un nombre lisible.`,
        },
      ],
    };
  }
  if (uniteRetenue === undefined) {
    return {
      grammes: null,
      problemes: [
        {
          champ,
          gravite: 'erreur',
          code: 'unite_manquante',
          message: `Choisissez kg ou g pour la ${nom} « ${brut.trim()} ».`,
        },
      ],
    };
  }

  const [entier, frac = ''] = nombre.split(/[.,]/) as [string, string?];
  const problemes: Probleme[] = [];
  let grammes: number;
  if (uniteRetenue === 'kg') {
    const f = frac.padEnd(3, '0');
    grammes = arrondir2(Number(`${entier}${f.slice(0, 3)}.${f.slice(3) || '0'}`));
  } else {
    grammes = arrondir2(Number(`${entier}.${frac || '0'}`));
    if (/^[0-9]+[.,][0-9]{3}$/.test(nombre)) {
      // « 1.250 g » : séparateur de milliers ou décimale ? On lit 1 250 g et on le signale.
      grammes = Number(`${entier}${frac}`);
      problemes.push({
        champ,
        gravite: 'avertissement',
        code: 'a_verifier',
        message: `La ${nom} « ${brut.trim()} » est lue ${fmt(grammes)} g (séparateur de milliers) : à vérifier.`,
      });
    }
  }

  // Une masse triée à 0 est admise (stock inconnu, question 9) ; une masse brute nulle ne l'est pas.
  if (negatif || grammes < 0 || (grammes === 0 && champ === 'masseBrute')) {
    return {
      grammes: null,
      problemes: [
        {
          champ,
          gravite: 'erreur',
          code: 'masse_invalide',
          message: `La ${nom} doit être supérieure à 0 (lu : « ${brut.trim()} »).`,
        },
      ],
    };
  }
  if (grammes > MASSE_ELEVEE_G) {
    problemes.push({
      champ,
      gravite: 'avertissement',
      code: 'masse_elevee',
      message: `La ${nom} de ${fmt(grammes)} g est très élevée : vérifiez l'unité (kg ou g).`,
    });
  }
  return { grammes, problemes };
}

/**
 * Cohérence des deux masses, en grammes. D-15 : la triée au-dessus de la brute bloque ici, les deux
 * masses se corrigent sur place (au tri, simple avertissement : voir controlerTri).
 */
export function controlerMasses(brute: number | null, triee: number | null): Probleme[] {
  const problemes: Probleme[] = [];
  if (brute !== null && triee !== null && triee > brute) {
    problemes.push({
      champ: 'masseTriee',
      gravite: 'erreur',
      code: 'triee_superieure_brute',
      message: `La masse triée (${fmt(triee)} g) dépasse la masse brute (${fmt(brute)} g).`,
    });
  }
  if (triee === 0) {
    problemes.push({
      champ: 'masseTriee',
      gravite: 'avertissement',
      code: 'stock_inconnu',
      message: 'Masse triée à 0 : le stock sera considéré comme inconnu.',
    });
  }
  return problemes;
}
