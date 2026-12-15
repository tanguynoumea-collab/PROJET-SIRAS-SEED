// Numéro de lot « lu, sinon proposé » (D-01, règle H2 de la phase 1).
import { serieVersDateUtc } from '../dates/serie';
import { analyserNumeroLot, ErreurRangEpuise, proposerNumeroLot } from '../lot/numeroLot';
import { semaineIso } from '../lot/semaineIso';
import type { SerieExcel } from '../modele/types';
import type { Probleme } from './types';

export interface EntreeNumeroLot {
  texte: string | undefined;
  origine: 'lu' | 'propose' | 'saisi';
  dateReception: SerieExcel | null;
  numerosBase: readonly string[];
  numerosFile: readonly string[];
}

export interface ResultatNumeroLot {
  numero: string | null;
  numeroPropose: string | null;
  problemes: Probleme[];
}

const deuxChiffres = (n: number): string => String(n).padStart(2, '0');

/** Numéro de lot saisi, sans espaces, points ni tirets : forme comparée par le contrôle et par les numéros réservés (07.3 D-03). */
export function nettoyerNumeroLot(texte: string | undefined): string {
  return (texte ?? '').replace(/[\s.-]/g, '');
}

export function controlerNumeroLot(entree: EntreeNumeroLot): ResultatNumeroLot {
  const { dateReception, numerosBase, numerosFile } = entree;
  const problemes: Probleme[] = [];
  const brut = (entree.texte ?? '').trim();
  const nettoye = nettoyerNumeroLot(brut);

  // Proposition calculée sur la base et la file : deux fiches d'une même semaine ont des rangs consécutifs.
  let numeroPropose: string | null = null;
  if (dateReception !== null) {
    try {
      numeroPropose = proposerNumeroLot(dateReception, [...numerosBase, ...numerosFile]);
    } catch (e) {
      if (!(e instanceof ErreurRangEpuise)) throw e;
      problemes.push({
        champ: 'numeroLot',
        gravite: 'erreur',
        code: 'rangs_epuises',
        message: e.message,
      });
    }
  }

  if (entree.origine === 'propose' || nettoye === '') {
    if (numeroPropose !== null) {
      problemes.push({
        champ: 'numeroLot',
        gravite: 'info',
        code: 'numero_propose',
        message: `Aucun numéro lu : le numéro ${numeroPropose} est proposé.`,
      });
    }
    return { numero: numeroPropose, numeroPropose, problemes };
  }

  const action = numeroPropose
    ? { libelle: `Utiliser ${numeroPropose}`, valeur: numeroPropose }
    : undefined;
  const analyse = analyserNumeroLot(nettoye);
  if (!analyse) {
    problemes.push({
      champ: 'numeroLot',
      gravite: 'erreur',
      code: 'hors_format',
      message: `Le numéro lu « ${brut} » n'a pas le format AASSII (année, semaine, rang à deux chiffres).`,
      ...(action ? { action } : {}),
    });
    return { numero: null, numeroPropose, problemes };
  }

  if (dateReception !== null) {
    const d = serieVersDateUtc(dateReception);
    const iso = semaineIso(d);
    const aaIso = iso.annee % 100;
    if (analyse.aa !== aaIso) {
      if (analyse.aa === d.getUTCFullYear() % 100) {
        problemes.push({
          champ: 'numeroLot',
          gravite: 'avertissement',
          code: 'annee_formule_civile',
          message: `Le numéro ${nettoye} porte l'année civile (${deuxChiffres(analyse.aa)}) alors que l'année ISO de la réception est ${deuxChiffres(aaIso)}.`,
        });
      } else {
        problemes.push({
          champ: 'numeroLot',
          gravite: 'erreur',
          code: 'annee_incoherente',
          message: `L'année ${deuxChiffres(analyse.aa)} du numéro ${nettoye} ne correspond pas à la date de réception (${deuxChiffres(aaIso)}).`,
          ...(action ? { action } : {}),
        });
      }
    } else if (analyse.ss !== iso.semaine) {
      problemes.push({
        champ: 'numeroLot',
        gravite: 'avertissement',
        code: 'semaine_differente',
        message: `La semaine ${deuxChiffres(analyse.ss)} du numéro ${nettoye} diffère de la semaine ISO de la réception (${deuxChiffres(iso.semaine)}).`,
      });
    }
  }

  if (numerosBase.includes(nettoye) || numerosFile.includes(nettoye)) {
    const dansBase = numerosBase.includes(nettoye);
    problemes.push({
      champ: 'numeroLot',
      gravite: 'erreur',
      code: 'doublon',
      message: dansBase
        ? `Le numéro ${nettoye} existe déjà dans votre base.`
        : `Le numéro ${nettoye} est déjà pris par une autre fiche en cours.`,
      ...(numeroPropose
        ? { action: { libelle: 'Utiliser le numéro suivant', valeur: numeroPropose } }
        : {}),
    });
  }
  return { numero: nettoye, numeroPropose, problemes };
}
