// FORMAT 1 : lu seulement par les scripts de migration.
// BASE-02 (D-13) : détection pure des anomalies de la base. Rien n'est corrigé ni modifié.
import type { Classeur, SerieExcel } from '../../modele/types';
import { serieVersDateUtc } from '../../dates/serie';
import { analyserNumeroLot } from '../../lot/numeroLot';
import { semaineIso } from '../../lot/semaineIso';
import { calculerStock, extraireMasseOrigine, mentionsRemarque } from '../stock/stock';

export type CategorieAnomalie =
  | 'doublon'
  | 'numero_hors_format'
  | 'annee_incoherente'
  | 'annee_formule_civile'
  | 'espece_hors_liste'
  | 'espece_vide'
  | 'masse_triee_zero'
  | 'masse_triee_vide'
  | 'double_mention'
  | 'clients_combines'
  | 'client_casse';

export interface Anomalie {
  categorie: CategorieAnomalie;
  ligneExcel: number;
  numeroLot: string;
  espece: string | null;
  dateReception: SerieExcel | null;
  valeurEnCause: string;
  detail: string;
}

export const ORDRE_CATEGORIES: readonly CategorieAnomalie[] = [
  'doublon',
  'numero_hors_format',
  'annee_incoherente',
  'annee_formule_civile',
  'espece_hors_liste',
  'espece_vide',
  'masse_triee_zero',
  'masse_triee_vide',
  'double_mention',
  'clients_combines',
  'client_casse',
];

export const LIBELLES_CATEGORIES: Record<CategorieAnomalie, string> = {
  doublon: 'Numéro de lot en double',
  numero_hors_format: 'Numéro de lot hors format',
  annee_incoherente: 'Année du numéro de lot incohérente avec la date de réception',
  annee_formule_civile: 'Année du numéro de lot calculée en année civile (défaut de la formule)',
  espece_hors_liste: 'Espèce absente de la liste',
  espece_vide: 'Espèce non renseignée',
  masse_triee_zero: 'Masse triée à 0',
  masse_triee_vide: 'Masse triée non renseignée',
  double_mention: 'Remarque à double mention (épuisement et masse d’origine)',
  clients_combines: 'Client combiné (plusieurs clients dans une case)',
  client_casse: 'Client écrit avec une casse différente de la forme habituelle',
};

const LIBELLES_EPUISE = {
  elimine: 'éliminé',
  entierement_fourni: 'entièrement fourni',
  entierement_seme: 'entièrement semé',
} as const;

const CLIENT_COMBINE = /\/|\+|,|\set\s|&/i;

const normaliserEspece = (s: string): string => s.trim().toLowerCase();

export function detecterAnomalies(classeur: Classeur): Anomalie[] {
  const sortie: Anomalie[] = [];

  const especesExactes = new Set(classeur.listes.especes.map((e) => e.nomLatin));
  const especesNormalisees = new Set(
    classeur.listes.especes.map((e) => normaliserEspece(e.nomLatin)),
  );

  const lignesParNumero = new Map<string, number[]>();
  for (const l of classeur.lots) {
    const liste = lignesParNumero.get(l.numeroLot);
    if (liste) liste.push(l.ligne);
    else lignesParNumero.set(l.numeroLot, [l.ligne]);
  }

  // Variantes de casse d'un même client : la forme la plus fréquente fait référence.
  const formesClient = new Map<string, Map<string, number>>();
  for (const l of classeur.lots) {
    if (l.client == null || l.client.trim() === '') continue;
    const cle = l.client.trim().toLowerCase();
    const formes = formesClient.get(cle) ?? new Map<string, number>();
    formes.set(l.client, (formes.get(l.client) ?? 0) + 1);
    formesClient.set(cle, formes);
  }
  const formeHabituelle = (client: string): string => {
    let meilleure = client;
    let max = -1;
    for (const [f, n] of formesClient.get(client.trim().toLowerCase()) ?? []) {
      if (n > max) {
        max = n;
        meilleure = f;
      }
    }
    return meilleure;
  };

  for (const l of classeur.lots) {
    const ajouter = (categorie: CategorieAnomalie, valeurEnCause: string, detail: string): void => {
      sortie.push({
        categorie,
        ligneExcel: l.ligne,
        numeroLot: l.numeroLot,
        espece: l.espece,
        dateReception: l.dateReception,
        valeurEnCause,
        detail,
      });
    };

    // Doublons
    const memes = lignesParNumero.get(l.numeroLot) ?? [];
    if (memes.length > 1) {
      const autres = memes.filter((x) => x !== l.ligne);
      ajouter(
        'doublon',
        l.numeroLot,
        `même numéro que la ou les lignes ${autres.join(', ')} (${memes.length} lignes en tout)`,
      );
    }

    // Format et année
    const analyse = analyserNumeroLot(l.numeroLot);
    if (analyse === null) {
      ajouter(
        'numero_hors_format',
        l.numeroLot,
        'le numéro ne suit pas le format AASSII (6 chiffres)',
      );
    } else if (l.dateReception != null) {
      const date = serieVersDateUtc(l.dateReception);
      const iso = semaineIso(date).annee % 100;
      const civile = date.getUTCFullYear() % 100;
      if (analyse.aa !== iso) {
        const aaTxt = String(analyse.aa).padStart(2, '0');
        if (analyse.aa === civile) {
          ajouter(
            'annee_formule_civile',
            l.numeroLot,
            `AA = ${aaTxt} (année civile) alors que l'année ISO de la date de réception est ${String(iso).padStart(2, '0')}`,
          );
        } else {
          ajouter(
            'annee_incoherente',
            l.numeroLot,
            `AA = ${aaTxt}, année civile ${String(civile).padStart(2, '0')}, année ISO ${String(iso).padStart(2, '0')}`,
          );
        }
      }
    }

    // Espèce
    if (l.espece == null || l.espece.trim() === '') {
      ajouter('espece_vide', '', 'aucune espèce renseignée');
    } else if (
      !especesExactes.has(l.espece) &&
      !especesNormalisees.has(normaliserEspece(l.espece))
    ) {
      ajouter('espece_hors_liste', l.espece, 'cette espèce ne figure pas dans l’onglet Listes');
    }

    // Masse triée
    if (l.masseTrieeG == null) {
      ajouter('masse_triee_vide', '', 'la masse triée n’est pas renseignée');
    } else if (l.masseTrieeG === 0) {
      const statut = calculerStock(l, []);
      let detail = 'stock inconnu (aucune remarque)';
      if (statut.type === 'epuise') {
        detail = `épuisé (${LIBELLES_EPUISE[statut.motif]})`;
      } else if (statut.type === 'inconnu' && statut.motif === 'masse_origine_en_remarque') {
        detail =
          statut.masseOrigineG != null
            ? `stock inconnu (masse d'origine ${statut.masseOrigineG} g)`
            : `stock inconnu (masse d'origine non lisible)`;
      }
      ajouter('masse_triee_zero', '0', detail);
    }

    // Double mention
    if (l.remarques != null) {
      const m = mentionsRemarque(l.remarques);
      if (m.epuise !== null && m.masseOrigine) {
        const origine = extraireMasseOrigine(l.remarques);
        ajouter(
          'double_mention',
          l.remarques,
          `épuisé (${LIBELLES_EPUISE[m.epuise]}) l'emporte sur la masse d'origine ${origine != null ? `${origine} g` : 'non lisible'}`,
        );
      }
    }

    // Clients combinés
    if (l.client != null && CLIENT_COMBINE.test(l.client)) {
      ajouter('clients_combines', l.client, 'plusieurs clients semblent saisis dans la même case');
    } else if (l.client != null && l.client.trim() !== '') {
      const reference = formeHabituelle(l.client);
      if (reference !== l.client) {
        ajouter('client_casse', l.client, `la forme habituelle est « ${reference} »`);
      }
    }
  }

  const rang = (c: CategorieAnomalie): number => ORDRE_CATEGORIES.indexOf(c);
  return sortie.sort(
    (a, b) => rang(a.categorie) - rang(b.categorie) || a.ligneExcel - b.ligneExcel,
  );
}
