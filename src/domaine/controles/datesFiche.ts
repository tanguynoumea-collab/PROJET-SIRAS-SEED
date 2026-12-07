// Dates de la fiche : analyse J/M/AA, plausibilité avec l'horloge injectée (aucune lecture de l'heure système).
import { dateUtcVersSerie, serieVersDateUtc } from '../dates/serie';
import type { SerieExcel } from '../modele/types';
import type { ChampSaisie, Probleme } from './types';

export const DATE_MIN_RECEPTION = Date.UTC(2016, 0, 1);
export const MARGE_FUTUR_JOURS = 1;
export const ANCIENNETE_AVERTISSEMENT_MOIS = 12;

type ChampDate = Extract<ChampSaisie, 'dateReception' | 'dateComptage' | 'dateGermination'>;

const NOM_CHAMP: Record<ChampDate, string> = {
  dateReception: 'date de réception',
  dateComptage: 'date de comptage',
  dateGermination: 'date de mise en germination',
};

const jj = (s: SerieExcel): string => {
  const d = serieVersDateUtc(s);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
};

/** « 21/11/26 », séparateurs / . - espace ; refuse les dates impossibles (31/02). */
export function analyserDateFiche(
  brut: string,
  champ: ChampDate = 'dateReception',
): { serie: SerieExcel | null; problemes: Probleme[] } {
  const texte = brut.trim().replace(/\s+/g, ' ');
  if (texte === '') return { serie: null, problemes: [] };
  const erreur = (code: string, message: string) => ({
    serie: null,
    problemes: [{ champ, gravite: 'erreur' as const, code, message }],
  });
  const m = /^([0-9]{1,2})[/. -]([0-9]{1,2})[/. -]([0-9]{2}|[0-9]{4})$/.exec(texte);
  if (!m) {
    return erreur(
      'date_illisible',
      `La ${NOM_CHAMP[champ]} « ${texte} » n'est pas lisible (attendu jour/mois/année).`,
    );
  }
  const jour = Number(m[1]);
  const mois = Number(m[2]);
  const annee = m[3]!.length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const serie = dateUtcVersSerie(new Date(Date.UTC(annee, mois - 1, jour)));
  const d = serieVersDateUtc(serie);
  if (d.getUTCFullYear() !== annee || d.getUTCMonth() !== mois - 1 || d.getUTCDate() !== jour) {
    return erreur(
      'date_impossible',
      `La ${NOM_CHAMP[champ]} « ${texte} » n'existe pas dans le calendrier.`,
    );
  }
  return { serie, problemes: [] };
}

/** Réception : de 2016 à demain ; plus de 12 mois en arrière, avertissement. */
export function verifierDateReception(serie: SerieExcel, aujourdhui: Date): Probleme[] {
  const auj = dateUtcVersSerie(aujourdhui);
  if (serie > auj + MARGE_FUTUR_JOURS) {
    return [
      {
        champ: 'dateReception',
        gravite: 'erreur',
        code: 'date_future',
        message: `La date de réception ${jj(serie)} est dans le futur.`,
      },
    ];
  }
  if (serie < dateUtcVersSerie(new Date(DATE_MIN_RECEPTION))) {
    return [
      {
        champ: 'dateReception',
        gravite: 'erreur',
        code: 'date_trop_ancienne',
        message: `La date de réception ${jj(serie)} est antérieure au 01/01/2016.`,
      },
    ];
  }
  const limite = new Date(
    Date.UTC(aujourdhui.getUTCFullYear(), aujourdhui.getUTCMonth(), aujourdhui.getUTCDate()),
  );
  limite.setUTCMonth(limite.getUTCMonth() - ANCIENNETE_AVERTISSEMENT_MOIS);
  if (serie < dateUtcVersSerie(limite)) {
    return [
      {
        champ: 'dateReception',
        gravite: 'avertissement',
        code: 'date_ancienne',
        message: `La date de réception ${jj(serie)} remonte à plus de ${ANCIENNETE_AVERTISSEMENT_MOIS} mois : vérifiez l'année.`,
      },
    ];
  }
  return [];
}

/** Comptage ou germination : pas avant la réception, pas dans le futur. */
export function verifierDateSuivi(
  champ: 'dateComptage' | 'dateGermination',
  serie: SerieExcel,
  reception: SerieExcel | null,
  aujourdhui: Date,
): Probleme[] {
  const problemes: Probleme[] = [];
  if (serie > dateUtcVersSerie(aujourdhui) + MARGE_FUTUR_JOURS) {
    problemes.push({
      champ,
      gravite: 'erreur',
      code: 'date_future',
      message: `La ${NOM_CHAMP[champ]} ${jj(serie)} est dans le futur.`,
    });
  }
  if (reception !== null && serie < reception) {
    problemes.push({
      champ,
      gravite: 'erreur',
      code: 'avant_reception',
      message: `La ${NOM_CHAMP[champ]} ${jj(serie)} est antérieure à la réception (${jj(reception)}).`,
    });
  }
  return problemes;
}
