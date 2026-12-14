// Outils communs aux contrôles de gestes : recherche du lot, contrôle de date, fabriques de cellules.
import type { SerieExcel, ValeurCellule } from '../modele/types';
import { cleIdentifiant } from '../stock/identifiant';
import type { LotCalcule, VueBase } from '../stock/vueLots';
import {
  MESSAGES_GESTE,
  type ChampGeste,
  type CodeProblemeGeste,
  type EcrituresGeste,
  type ProblemeGeste,
  type ResultatGeste,
} from './types';

/** 1er janvier 2016 : en dessous, la date est jugée très ancienne. */
export const SERIE_2016 = 42370;

export const texte = (valeur: string): ValeurCellule => ({ type: 'texte', valeur });
export const nombre = (valeur: number): ValeurCellule => ({ type: 'nombre', valeur });
export const date = (serie: SerieExcel): ValeurCellule => ({ type: 'date', serie });

const FORMAT_GRAMMES = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });
export const fmtGrammes = (x: number): string => FORMAT_GRAMMES.format(x);

export function probleme(
  code: CodeProblemeGeste,
  champ: ChampGeste,
  gravite: ProblemeGeste['gravite'],
  message: string,
): ProblemeGeste {
  return { code, champ, gravite, message };
}

interface CodesRecherche {
  introuvable: CodeProblemeGeste;
  enDouble: CodeProblemeGeste;
  champ: ChampGeste;
  messageEnDouble: string;
}

const CODES_LOT: CodesRecherche = {
  introuvable: 'lot_introuvable',
  enDouble: 'lot_en_double',
  champ: 'lot',
  messageEnDouble: MESSAGES_GESTE.lotEnDouble,
};

export const CODES_DESTINATION: CodesRecherche = {
  introuvable: 'destination_introuvable',
  enDouble: 'destination_en_double',
  champ: 'destination',
  messageEnDouble: MESSAGES_GESTE.destinationEnDouble,
};

/** Cherche un lot par identifiant exact (sans casse) : jamais par numéro. */
export function trouverLot(
  vue: VueBase,
  identifiant: string,
  codes: CodesRecherche = CODES_LOT,
): { lot: LotCalcule | null; probleme: ProblemeGeste | null } {
  const id = identifiant.trim();
  const trouves = vue.parCle.get(cleIdentifiant(id)) ?? [];
  if (trouves.length === 0) {
    return {
      lot: null,
      probleme: probleme(
        codes.introuvable,
        codes.champ,
        'erreur',
        MESSAGES_GESTE.lotIntrouvable(id),
      ),
    };
  }
  const premier = trouves[0] ?? null;
  if (trouves.length > 1 || premier?.identifiantEnDouble === true) {
    return {
      lot: null,
      probleme: probleme(codes.enDouble, codes.champ, 'erreur', codes.messageEnDouble),
    };
  }
  return { lot: premier, probleme: null };
}

/** Date d'un geste : absente ou future = erreur ; très ancienne ou avant la réception = avertissement. */
export function controlerDateGeste(
  serie: SerieExcel | null,
  opts: { aujourdhui: SerieExcel; reception: SerieExcel | null; champ: ChampGeste },
): ProblemeGeste[] {
  const problemes: ProblemeGeste[] = [];
  if (serie === null) {
    problemes.push(probleme('date_absente', opts.champ, 'erreur', MESSAGES_GESTE.dateAbsente));
    return problemes;
  }
  if (serie > opts.aujourdhui) {
    problemes.push(probleme('date_future', opts.champ, 'erreur', MESSAGES_GESTE.dateFuture));
  } else if (serie < SERIE_2016) {
    problemes.push(
      probleme('date_ancienne', opts.champ, 'avertissement', MESSAGES_GESTE.dateAncienne),
    );
  }
  if (opts.reception !== null && serie < opts.reception) {
    problemes.push(
      probleme('date_avant_reception', opts.champ, 'avertissement', MESSAGES_GESTE.avantReception),
    );
  }
  return problemes;
}

/** Assemble le résultat : pret seulement sans erreur, et les écritures sont retirées s'il y en a une. */
export function resultat(
  problemes: ProblemeGeste[],
  lot: LotCalcule | null,
  ecritures: EcrituresGeste | null,
  recapitulatif: string | null,
  statutApres: string | null,
): ResultatGeste {
  const erreur = problemes.some((p) => p.gravite === 'erreur');
  return {
    pret: !erreur && ecritures !== null,
    problemes,
    lot,
    ecritures: erreur ? null : ecritures,
    recapitulatif: erreur ? null : recapitulatif,
    statutApres: erreur ? null : statutApres,
  };
}
