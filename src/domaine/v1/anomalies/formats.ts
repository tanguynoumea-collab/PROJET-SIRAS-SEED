// FORMAT 1 : lu seulement par les scripts de migration.
import { serieVersDateUtc } from '../../dates/serie';
import {
  LIBELLES_CATEGORIES,
  ORDRE_CATEGORIES,
  type Anomalie,
  type CategorieAnomalie,
} from './detecterAnomalies';
import { champCsv } from '../../commun/csv';
import type { SerieExcel } from '../../modele/types';

const BOM = '﻿';
const ENTETE_CSV = 'categorie;ligne_excel;numero_lot;espece;date_reception;valeur_en_cause;detail';

function formaterDate(s: SerieExcel | null): string {
  if (s == null) return '';
  const d = serieVersDateUtc(s);
  const jj = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${jj}/${mm}/${String(d.getUTCFullYear()).padStart(4, '0')}`;
}

/** CSV pour Excel : BOM UTF-8, séparateur point-virgule, fins de ligne CRLF. */
export function versCsv(anomalies: Anomalie[]): string {
  const lignes = anomalies.map((a) =>
    [
      LIBELLES_CATEGORIES[a.categorie],
      String(a.ligneExcel),
      a.numeroLot,
      a.espece ?? '',
      formaterDate(a.dateReception),
      a.valeurEnCause,
      a.detail,
    ]
      .map(champCsv)
      .join(';'),
  );
  return BOM + [ENTETE_CSV, ...lignes].join('\r\n') + '\r\n';
}

const EXPLICATIONS: Record<CategorieAnomalie, string> = {
  doublon: 'Le même numéro de lot apparaît sur plusieurs lignes du Stock.',
  numero_hors_format:
    'Le numéro de lot n’a pas la forme AASSII (année, semaine, rang : 6 chiffres).',
  annee_incoherente:
    'Les deux premiers chiffres du numéro ne correspondent ni à l’année ISO ni à l’année civile de la date de réception.',
  annee_formule_civile:
    'Le numéro porte l’année civile au lieu de l’année ISO : c’est le défaut connu de la formule du classeur aux changements d’année (information, pas une erreur de saisie).',
  espece_hors_liste: 'Le nom d’espèce saisi ne figure pas dans l’onglet Listes.',
  espece_vide: 'Aucune espèce n’est renseignée pour ce lot.',
  masse_triee_zero:
    'La masse triée vaut 0 : le stock est classé « inconnu » ou « épuisé » selon les remarques.',
  masse_triee_vide: 'La masse triée n’est pas renseignée.',
  double_mention:
    'La remarque indique à la fois un épuisement et la « masse triée d’origine » : l’épuisement l’emporte (à confirmer).',
  clients_combines:
    'La case Client semble contenir plusieurs clients (par exemple Client A/Client B).',
  client_casse:
    'Le client est écrit avec une casse différente de la forme la plus fréquente (par exemple « client a » au lieu de « Client A »).',
};

function celluleMd(v: string): string {
  return v.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function versMarkdown(
  anomalies: Anomalie[],
  meta: { source: string; genereLe: string; nbLots: number; nbSorties: number },
): string {
  const parCategorie = new Map<CategorieAnomalie, Anomalie[]>();
  for (const c of ORDRE_CATEGORIES) parCategorie.set(c, []);
  for (const a of anomalies) parCategorie.get(a.categorie)?.push(a);

  const l: string[] = [];
  l.push('# Anomalies de la base de stock', '');
  l.push(`Généré le ${meta.genereLe}.`);
  l.push(`Source : ${meta.source}`);
  l.push(`Lots lus : ${meta.nbLots}. Sorties lues : ${meta.nbSorties}.`, '');
  l.push('## Comptes par catégorie', '');
  l.push('| Catégorie | Nombre de lignes |', '| --- | ---: |');
  for (const c of ORDRE_CATEGORIES) {
    l.push(`| ${LIBELLES_CATEGORIES[c]} | ${parCategorie.get(c)?.length ?? 0} |`);
  }
  l.push('', `Total : ${anomalies.length} signalements.`, '');

  for (const c of ORDRE_CATEGORIES) {
    const liste = parCategorie.get(c) ?? [];
    l.push(`## ${LIBELLES_CATEGORIES[c]} (${liste.length})`, '');
    l.push(EXPLICATIONS[c], '');
    if (liste.length === 0) {
      l.push('Aucun cas.', '');
      continue;
    }
    l.push('| Ligne Excel | Numéro | Espèce | Valeur en cause |', '| ---: | --- | --- | --- |');
    for (const a of liste.slice(0, 20)) {
      l.push(
        `| ${a.ligneExcel} | ${celluleMd(a.numeroLot)} | ${celluleMd(a.espece ?? '')} | ${celluleMd(a.valeurEnCause)} |`,
      );
    }
    if (liste.length > 20)
      l.push('', `… et ${liste.length - 20} autres lignes (voir anomalies.csv).`);
    l.push('');
  }

  l.push('## À savoir', '');
  l.push("Aucune donnée n'a été corrigée : chaque ligne est à trancher par l'utilisatrice.");
  l.push('La liste complète, ligne par ligne, est dans `anomalies.csv` (à ouvrir dans Excel).', '');
  return l.join('\n');
}
