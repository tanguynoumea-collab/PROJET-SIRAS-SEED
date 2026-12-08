// Rapports de la migration v2 (MIGR-02, MIGR-03) : Markdown et CSV, produits sous donnees/ seulement
// (ils contiennent des valeurs réelles et ne sont jamais committés).
import type { RapportControle } from './controle';
import { ORDRE_ANOMALIES_V2, type AnomalieV2, type CategorieAnomalieV2 } from './types';

const BOM = '﻿';

function champ(v: string): string {
  return /[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function celluleMd(v: string): string {
  return v.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

const nb = (n: number | null): string => (n === null ? '(vide)' : String(n));

export const LIBELLES_ANOMALIES_V2: Record<CategorieAnomalieV2, string> = {
  masse_inconnue: 'Lots sans masse',
  a_trier_historique: 'Lots à trier (historique)',
  masse_zero_sans_origine: 'Masse nulle sans masse d’origine',
  masse_reprise_remarque: 'Masse reprise depuis la remarque',
  masse_origine_inferieure: 'Masse d’origine inférieure à la masse actuelle',
  masse_negative: 'Masse négative',
  restant_negatif: 'Restant négatif',
  identifiant_doublon: 'Identifiants en double',
  identifiant_corrige: 'Identifiants corrigés',
  numero_hors_format: 'Numéros hors format',
  code_espece_absent: 'Code espèce absent',
  espece_hors_liste: 'Espèce hors liste',
  alerte_remarque: 'Alertes de remarque',
  clotures_multiples: 'Clôtures multiples',
  fusion_destination_inconnue: 'Fusion vers un lot inconnu',
  sortie_ambigue: 'Sorties ambiguës',
  sortie_orpheline: 'Sorties orphelines',
  lieu_non_decoupe: 'Lieux non découpés',
  test_sans_date: 'Tests sans date',
};

export const EXPLICATIONS_ANOMALIES_V2: Record<CategorieAnomalieV2, string> = {
  masse_inconnue:
    'Aucune masse triée n’est connue pour ce lot : elle reste vide dans la nouvelle base, sans valeur inventée.',
  a_trier_historique:
    'Le lot porte une masse brute mais pas de masse triée : il apparaît « À trier » dans la nouvelle base.',
  masse_zero_sans_origine:
    'La masse triée vaut 0 et aucune masse d’origine n’est écrite en remarque : on ne sait pas si le lot est épuisé ou jamais trié, la masse est laissée vide.',
  masse_reprise_remarque:
    'La masse d’origine lue dans la remarque remplace la masse 0 de l’ancien classeur ; l’écart est consigné.',
  masse_origine_inferieure:
    'La masse d’origine écrite en remarque est inférieure à la masse actuelle : la masse actuelle est gardée.',
  masse_negative:
    'La masse triée est négative dans l’ancien classeur : elle est gardée et signalée.',
  restant_negatif:
    'Le restant trié du lot est négatif : les sorties dépassent la masse connue. À vérifier avec la fiche.',
  identifiant_doublon:
    'Le même identifiant apparaît sur plusieurs lots : un suffixe -B, -C est ajouté dans l’ordre des lignes (à confirmer).',
  identifiant_corrige:
    'L’identifiant a été corrigé (espaces, caractère interdit ou code espèce absent) pour respecter le format.',
  numero_hors_format: 'Le numéro de lot n’a pas la forme AASSII (année, semaine, rang).',
  code_espece_absent: 'Aucun code espèce n’a pu être déterminé pour ce lot.',
  espece_hors_liste: 'Le nom d’espèce n’est pas dans la liste des espèces.',
  alerte_remarque:
    'La remarque contient un mot d’alerte (par exemple « à vérifier » ou « erreur ») : le texte est conservé tel quel.',
  clotures_multiples:
    'Plusieurs clôtures différentes sont lues dans la remarque : la première est retenue.',
  fusion_destination_inconnue: 'La remarque indique une fusion vers un lot qui n’existe pas.',
  sortie_ambigue:
    'Plusieurs lots portent le numéro de cette sortie : elle est enregistrée sans lot et à rattacher à la main.',
  sortie_orpheline:
    'Aucun lot ne porte le numéro de cette sortie : elle est enregistrée sans lot et à rattacher à la main.',
  lieu_non_decoupe:
    'Le lieu de collecte contient plusieurs parties sans parenthèses : il n’a pas été découpé en commune et site.',
  test_sans_date: 'Un test de comptage ou de germination est présent sans date.',
};

function titreVerdict(r: RapportControle): string {
  return r.verdict.ok ? 'VERDICT : POSITIF' : 'VERDICT : ÉCHEC';
}

export function rapportControleMarkdown(
  r: RapportControle,
  meta: { source: string; condensatPlan: string; empreinteContenu?: string; genereLe: string },
): string {
  const l: string[] = [];
  l.push('# Contrôle de la migration v2', '');
  l.push(`Généré le ${meta.genereLe}.`);
  l.push(`Source : ${meta.source}`);
  l.push(`Condensat du plan : ${meta.condensatPlan}`);
  if (meta.empreinteContenu !== undefined)
    l.push(`Empreinte de contenu : ${meta.empreinteContenu}`);
  l.push('', `**${titreVerdict(r)}**`, '');
  if (!r.verdict.ok) for (const m of r.verdict.motifs) l.push(`- ${m}`);
  if (!r.verdict.ok) l.push('');

  l.push('## Comptes', '');
  l.push('| Mesure | Valeur |', '|---|---|');
  l.push(`| Lots (ancienne base) | ${r.comptes.lotsV1} |`);
  l.push(`| Lots (nouvelle base) | ${r.comptes.lotsV2} |`);
  l.push(`| Lots (plan) | ${r.comptes.lotsPlan} |`);
  l.push(`| Sorties (ancienne base) | ${r.comptes.sortiesV1} |`);
  l.push(`| Mouvements (nouvelle base) | ${r.comptes.mouvementsV2} |`);
  l.push(`| Mouvements attendus (sorties + ajustements) | ${r.comptes.mouvementsAttendus} |`);
  l.push(`| Tests (nouvelle base) | ${r.comptes.testsV2} |`);
  for (const [t, n] of Object.entries(r.comptes.preformatees)) {
    l.push(`| Lignes préformatées ${t} | ${n} |`);
  }
  l.push('');

  l.push('## Masse triée totale', '');
  l.push('| Mesure | Grammes |', '|---|---|');
  l.push(`| Ancienne base | ${r.masses.trieeV1Totale} |`);
  l.push(`| Nouvelle base | ${r.masses.trieeV2Totale} |`);
  l.push(`| Différence | ${r.masses.difference} |`);
  l.push(`| Expliquée par les reprises | ${r.masses.expliquee} |`);
  l.push(`| Résidu (doit valoir 0) | ${r.masses.residu} |`, '');

  l.push('## Parité avec Excel', '');
  if (r.parite.length === 0) {
    l.push(
      'Zéro écart : les valeurs calculées en TypeScript égalent celles recalculées par Excel.',
    );
  } else {
    l.push(
      `${r.parite.length} écart(s).`,
      '',
      '| Lot | Colonne | TypeScript | Excel |',
      '|---|---|---|---|',
    );
    for (const e of r.parite.slice(0, 200)) {
      l.push(
        `| ${celluleMd(e.identifiant)} | ${celluleMd(e.colonne)} | ${String(e.ts)} | ${String(e.excel)} |`,
      );
    }
  }
  l.push('');
  if (r.erreursCache.length === 0) l.push('Aucune cellule en erreur dans le fichier.', '');
  else l.push(`${r.erreursCache.length} cellule(s) en erreur dans le fichier.`, '');
  if (r.ecartsPlan.length === 0) l.push('Le fichier est fidèle au plan : zéro écart.', '');
  else {
    l.push(`Écarts entre le plan et le fichier : ${r.ecartsPlan.length}.`, '');
    l.push('| Tableau | Ligne | Colonne | Plan | Fichier |', '|---|---|---|---|---|');
    for (const e of r.ecartsPlan.slice(0, 200)) {
      l.push(
        `| ${e.table} | ${e.ligne} | ${celluleMd(e.entete)} | ${String(e.plan)} | ${String(e.fichier)} |`,
      );
    }
    l.push('');
  }

  l.push('## Écarts de restant par lot', '');
  if (r.ecartsLots.length === 0) l.push('Aucun lot dont le restant diffère.');
  else {
    l.push(
      `${r.ecartsLots.length} lot(s) dont le restant diffère de l’ancienne base ; ${r.ecartsLots.filter((e) => !e.explique).length} sans raison prévue.`,
      '',
      '| Lot | Ligne v1 | Numéro | Restant v1 | Restant v2 | Raisons |',
      '|---|---|---|---|---|---|',
    );
    for (const e of r.ecartsLots) {
      l.push(
        `| ${celluleMd(e.identifiant)} | ${e.ligneV1} | ${celluleMd(e.numeroLot)} | ${nb(e.restantV1)} | ${nb(e.restantV2)} | ${e.raisons.length === 0 ? 'NON EXPLIQUÉ' : e.raisons.join(', ')} |`,
      );
    }
  }
  l.push('');

  l.push('## Restant par espèce', '');
  l.push(
    '| Espèce | Restant v1 (g) | Restant v2 (g) | Écart (g) | Lots en écart |',
    '|---|---|---|---|---|',
  );
  for (const e of r.parEspece) {
    l.push(
      `| ${celluleMd(e.espece)} | ${e.restantV1} | ${e.restantV2} | ${e.ecart} | ${e.lotsEnEcart} |`,
    );
  }
  l.push('');

  l.push('## Catégories de l’audit', '');
  l.push(
    '| Catégorie | Lots | Ajustements | Somme des ajustements (g) | Action |',
    '|---|---|---|---|---|',
  );
  for (const c of r.categories) {
    l.push(
      `| ${c.categorie} | ${c.lots} | ${c.ajustements} | ${c.sommeAjustementsG} | ${celluleMd(c.action)} |`,
    );
  }
  l.push('');
  return l.join('\n');
}

const ENTETE_ECARTS =
  'type;identifiant;ligne_v1;numero_lot;espece;colonne;valeur_v1_ou_ts;valeur_v2_ou_excel;raisons';

/** Lots en écart puis écarts de parité : CSV pour Excel (BOM, `;`, CRLF). */
export function ecartsCsv(r: RapportControle): string {
  const lignes: string[] = [];
  for (const e of r.ecartsLots) {
    lignes.push(
      [
        'restant',
        e.identifiant,
        String(e.ligneV1),
        e.numeroLot,
        e.espece ?? '',
        'Restant trié (g)',
        e.restantV1 === null ? '' : String(e.restantV1),
        e.restantV2 === null ? '' : String(e.restantV2),
        e.raisons.length === 0 ? 'NON EXPLIQUÉ' : e.raisons.join(' + '),
      ]
        .map(champ)
        .join(';'),
    );
  }
  for (const e of r.parite) {
    lignes.push(
      [
        'parite',
        e.identifiant,
        '',
        '',
        '',
        e.colonne,
        String(e.ts ?? ''),
        String(e.excel ?? ''),
        '',
      ]
        .map(champ)
        .join(';'),
    );
  }
  return BOM + [ENTETE_ECARTS, ...lignes].join('\r\n') + '\r\n';
}

const ENTETE_ANOMALIES =
  'categorie;feuille_v1;ligne_v1;identifiant;numero_lot;valeur_en_cause;detail;tranchee';

export function anomaliesV2Csv(anomalies: readonly AnomalieV2[]): string {
  const lignes = anomalies.map((a) =>
    [
      LIBELLES_ANOMALIES_V2[a.categorie],
      a.feuilleV1,
      String(a.ligneV1),
      a.identifiant ?? '',
      a.numeroLot,
      a.valeurEnCause,
      a.detail,
      a.tranchee ? 'oui' : 'non',
    ]
      .map(champ)
      .join(';'),
  );
  return BOM + [ENTETE_ANOMALIES, ...lignes].join('\r\n') + '\r\n';
}

export function anomaliesV2Markdown(
  anomalies: readonly AnomalieV2[],
  meta: { source: string; lots: number; sorties: number; genereLe: string; question24: string },
): string {
  const l: string[] = [];
  l.push('# Anomalies de la migration v2', '');
  l.push(`Généré le ${meta.genereLe}.`);
  l.push(`Source : ${meta.source}`);
  l.push(
    `Lots lus : ${meta.lots}. Sorties lues : ${meta.sorties}. Anomalies : ${anomalies.length}.`,
  );
  l.push(`Question 24 : ${meta.question24}.`, '');
  l.push(
    'Rien n’est corrigé en silence : chaque point ci-dessous est signalé, avec la valeur en cause.',
    '',
  );
  l.push('## Résumé', '', '| Catégorie | Nombre |', '|---|---|');
  for (const c of ORDRE_ANOMALIES_V2) {
    l.push(
      `| ${LIBELLES_ANOMALIES_V2[c]} | ${anomalies.filter((a) => a.categorie === c).length} |`,
    );
  }
  l.push('');
  for (const c of ORDRE_ANOMALIES_V2) {
    const liste = anomalies.filter((a) => a.categorie === c);
    l.push(`## ${LIBELLES_ANOMALIES_V2[c]} (${liste.length})`, '');
    l.push(EXPLICATIONS_ANOMALIES_V2[c], '');
    if (liste.length === 0) {
      l.push('Aucun cas.', '');
      continue;
    }
    l.push(
      '| Feuille | Ligne | Identifiant | Numéro | Valeur en cause | Détail | Tranchée |',
      '|---|---|---|---|---|---|---|',
    );
    for (const a of liste) {
      l.push(
        `| ${a.feuilleV1} | ${a.ligneV1} | ${celluleMd(a.identifiant ?? '')} | ${celluleMd(a.numeroLot)} | ${celluleMd(a.valeurEnCause)} | ${celluleMd(a.detail)} | ${a.tranchee ? 'oui' : 'non'} |`,
      );
    }
    l.push('');
  }
  return l.join('\n');
}
