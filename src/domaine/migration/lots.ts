// Transformation des lots v1 en lignes TabStock et TabRepriseV1 (D-10 à D-15, D-18, D-21).
import { analyserNumeroLot } from '../lot/numeroLot';
import type { Listes, Lot } from '../modele/types';
import { arrondir3 } from '../stock/statut';
import { construireIdentifiant, cleIdentifiant } from '../stock/identifiant';
import { CLOTURES, type Cloture, type MotifCloture } from '../stock/valeursV2';
import { decouperLieu, scinderClient, type LieuDecoupe } from './listes';
import type { Decisions } from './decisions';
import { lireRemarque, type Fragment } from './remarques';
import {
  ErreurMigration,
  ligneVide,
  poser,
  type AnomalieV2,
  type CategorieAnomalieV2,
  type CategorieMasse,
  type LigneTable,
  type RaisonEcart,
  type SuiviLot,
} from './types';

export function categoriserMasse(masseV1: number | null, origine: number | null): CategorieMasse {
  if (masseV1 === null) return 'vide';
  if (masseV1 < 0) return 'negative';
  if (origine === null) return masseV1 === 0 ? 'zero_sans_origine' : 'sans_origine';
  if (masseV1 === 0) return 'zero_avec_origine';
  if (origine > masseV1) return 'entame';
  return origine < masseV1 ? 'origine_inferieure' : 'origine_egale';
}

export function masseTrieeV2(
  categorie: CategorieMasse,
  masseV1: number | null,
  origine: number | null,
  clotureLue: boolean,
): number | null {
  switch (categorie) {
    case 'zero_avec_origine':
    case 'entame':
    case 'vide':
      return origine;
    case 'zero_sans_origine':
      return clotureLue ? 0 : null;
    default:
      return masseV1;
  }
}

/** Ajustement d'inventaire qui garde le restant v1 : différence positive seulement. */
export function ajustementReprise(masseV1: number | null, masseV2: number | null): number | null {
  if (masseV1 === null || masseV2 === null || !(masseV2 > masseV1)) return null;
  return arrondir3(masseV2 - masseV1);
}

export function restantV1(
  masseV1: number | null,
  sortiesDuNumero: readonly { poidsFourniG: number | null }[],
): number | null {
  if (masseV1 === null) return null;
  let somme = 0;
  for (const s of sortiesDuNumero) if (s.poidsFourniG !== null) somme += s.poidsFourniG;
  return arrondir3(masseV1 - somme);
}

function anomalie(
  categorie: CategorieAnomalieV2,
  lot: Lot,
  identifiant: string | null,
  valeurEnCause: string,
  detail: string,
  tranchee = false,
): AnomalieV2 {
  return {
    categorie,
    feuilleV1: 'Stock',
    ligneV1: lot.ligne,
    identifiant,
    numeroLot: lot.numeroLot,
    valeurEnCause,
    detail,
    tranchee,
  };
}

/** rang 1 → B, 2 → C, 25 → Z, 26 → AA. */
function suffixe(rang: number): string {
  let n = rang + 1;
  let s = '';
  while (n > 0) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function codeEspece(
  espece: string | null,
  listes: Listes,
): { code: string | null; connue: boolean } {
  if (espece === null) return { code: null, connue: false };
  let e = listes.especes.find((x) => x.nomLatin === espece);
  if (e === undefined) {
    const cle = espece.trim().toLowerCase();
    e = listes.especes.find((x) => x.nomLatin.trim().toLowerCase() === cle);
  }
  return e === undefined ? { code: null, connue: false } : { code: e.code, connue: true };
}

/**
 * Identifiant figé de chaque lot (D-11). Doublons : par défaut provisoire 05-D1, les suivants reçoivent -B, -C
 * dans l'ordre des lignes, tant qu'ils ne sont pas tranchés dans le fichier de décisions (réversible : le suffixe
 * n'existe que dans le plan et le classeur produits).
 */
export function attribuerIdentifiants(
  lots: readonly Lot[],
  listes: Listes,
  decisions: Pick<Decisions, 'identifiants'>,
): { identifiants: string[]; anomalies: AnomalieV2[] } {
  const anomalies: AnomalieV2[] = [];
  const decidees = new Map<number, string>();
  for (const d of decisions.identifiants) {
    const lot = lots.find((l) => l.ligne === d.ligneV1);
    if (lot === undefined || lot.numeroLot !== d.numeroLot) {
      throw new ErreurMigration(
        'decision_inapplicable',
        `Décision inapplicable : la ligne ${d.ligneV1} ne porte pas le numéro ${d.numeroLot}. Le classeur a changé : mettez le fichier de décisions à jour.`,
      );
    }
    decidees.set(d.ligneV1, d.identifiant);
  }
  const reserves = new Set<string>([...decidees.values()].map(cleIdentifiant));
  // Base de chaque lot, avec les corrections et anomalies propres au lot.
  const bases = lots.map((lot) => {
    const { code, connue } = codeEspece(lot.espece, listes);
    const c = construireIdentifiant(code, lot.numeroLot);
    return {
      lot,
      base: c.identifiant,
      corrections: c.corrections,
      connue,
      codeNul: code === null || code.trim() === '',
    };
  });
  const groupes = new Map<string, number[]>();
  bases.forEach((b, i) => {
    const cle = cleIdentifiant(b.base);
    const g = groupes.get(cle);
    if (g) g.push(i);
    else groupes.set(cle, [i]);
  });
  const identifiants: string[] = new Array<string>(lots.length);
  const utilises = new Set<string>(reserves);
  bases.forEach((b, i) => {
    const decide = decidees.get(b.lot.ligne);
    if (decide !== undefined) identifiants[i] = decide;
  });
  for (const membres of groupes.values()) {
    let prochain = 1;
    let premierRang = true;
    for (const i of membres) {
      const { lot, base } = bases[i]!;
      if (decidees.has(lot.ligne)) continue;
      let id = base;
      if (premierRang && reserves.has(cleIdentifiant(id))) {
        throw new ErreurMigration(
          'decision_inapplicable',
          `Décision inapplicable : l'identifiant ${id} est déjà tranché pour un autre lot. Le classeur a changé : mettez le fichier de décisions à jour.`,
        );
      }
      if (!premierRang || utilises.has(cleIdentifiant(id))) {
        do {
          id = `${base}-${suffixe(prochain)}`;
          prochain += 1;
        } while (utilises.has(cleIdentifiant(id)));
      }
      premierRang = false;
      utilises.add(cleIdentifiant(id));
      identifiants[i] = id;
    }
  }
  bases.forEach((b, i) => {
    const id = identifiants[i]!;
    const { lot } = b;
    if (!b.connue) {
      anomalies.push(
        anomalie(
          'espece_hors_liste',
          lot,
          id,
          lot.espece ?? '',
          'Espèce absente de la liste des espèces : code « INCONNU ».',
        ),
      );
    }
    if (b.codeNul) {
      anomalies.push(
        anomalie(
          'code_espece_absent',
          lot,
          id,
          lot.espece ?? '',
          "Aucun code espèce : l'identifiant commence par INCONNU.",
        ),
      );
    }
    if (b.corrections.includes('espaces') || b.corrections.includes('caractere_interdit')) {
      anomalies.push(
        anomalie(
          'identifiant_corrige',
          lot,
          id,
          lot.numeroLot,
          "Le numéro a été corrigé pour former l'identifiant (espaces ou caractères interdits).",
        ),
      );
    }
    if (analyserNumeroLot(lot.numeroLot) === null) {
      anomalies.push(
        anomalie(
          'numero_hors_format',
          lot,
          id,
          lot.numeroLot,
          'Le numéro de lot ne suit pas le format AASSII.',
        ),
      );
    }
    const membres = groupes.get(cleIdentifiant(b.base)) ?? [];
    if (membres.length > 1) {
      const autres = membres.filter((j) => j !== i);
      const tranchee =
        decidees.has(lot.ligne) || autres.every((j) => decidees.has(bases[j]!.lot.ligne));
      anomalies.push(
        anomalie(
          'identifiant_doublon',
          lot,
          id,
          b.base,
          `Identifiant ${b.base} porté par ${membres.length} lots.`,
          tranchee,
        ),
      );
    }
  });
  return { identifiants, anomalies };
}

export interface ContexteLot {
  lieuxStockage: readonly string[];
  lieuxDecides: ReadonlyMap<string, { commune: string; site: string | null }>;
  resoudreNumero: (numero: string) => string | null;
  decisionMasse?: {
    masseTrieeG: number | null;
    cloture: Cloture | null;
    motif: MotifCloture | null;
  };
}

export interface LotTransforme {
  stock: LigneTable;
  reprise: LigneTable;
  fragments: Fragment[];
  suivi: SuiviLot;
  anomalies: AnomalieV2[];
  lieu: LieuDecoupe & { valeurV1: string | null };
  secondClient: boolean;
}

const premier = <T>(
  fragments: readonly Fragment[],
  type: string,
  lire: (f: Fragment) => T,
): T | null => {
  const f = fragments.find((x) => x.valeur.type === type);
  return f === undefined ? null : lire(f);
};

export function transformerLot(
  lot: Lot,
  identifiant: string,
  contexte: ContexteLot,
): LotTransforme {
  const anomalies: AnomalieV2[] = [];
  const raisonsEcart: RaisonEcart[] = [];
  const lecture = lireRemarque(lot.remarques, { lieuxStockage: contexte.lieuxStockage });
  const fragments = lecture.fragments;
  const origineG = fragments.find((f) => f.motif === 'masse_origine');
  const masseOrigine =
    origineG && origineG.valeur.type === 'masse' ? origineG.valeur.grammes : null;

  // Clôture lue : la première dans l'ordre Éliminé, Fusionné, Introuvable, Épuisé (historique).
  const clotures = fragments.flatMap((f) => (f.valeur.type === 'cloture' ? [f.valeur] : []));
  let clotureLue: (typeof clotures)[number] | null = null;
  for (const nom of CLOTURES) {
    const v = clotures.find((c) => c.cloture === nom);
    if (v !== undefined) {
      clotureLue = v;
      break;
    }
  }
  if (new Set(clotures.map((c) => c.cloture)).size > 1) {
    anomalies.push(
      anomalie(
        'clotures_multiples',
        lot,
        identifiant,
        lot.remarques ?? '',
        `Plusieurs clôtures lues : « ${clotureLue?.cloture} » retenue.`,
      ),
    );
  }

  const decision = contexte.decisionMasse;
  const categorie = categoriserMasse(lot.masseTrieeG, masseOrigine);
  let masseV2 = masseTrieeV2(categorie, lot.masseTrieeG, masseOrigine, clotureLue !== null);
  let cloture: Cloture | null = clotureLue?.cloture ?? null;
  let motif: MotifCloture | null = clotureLue?.motif ?? null;
  if (decision !== undefined) {
    masseV2 = decision.masseTrieeG;
    cloture = decision.cloture ?? cloture;
    motif = decision.motif ?? motif;
    raisonsEcart.push('decision_masse');
  }
  const tranchee = decision !== undefined;
  const brute = lot.masseBruteG;
  const enCause = lot.masseTrieeG === null ? '' : String(lot.masseTrieeG);
  switch (categorie) {
    case 'vide':
      if (masseOrigine !== null) {
        if (!tranchee) raisonsEcart.push('masse_reprise_remarque');
        anomalies.push(
          anomalie(
            'masse_reprise_remarque',
            lot,
            identifiant,
            enCause,
            "Masse triée vide : reprise de la masse d'origine lue dans les Remarques.",
            tranchee,
          ),
        );
      } else {
        anomalies.push(
          anomalie(
            'masse_inconnue',
            lot,
            identifiant,
            enCause,
            'Masse triée vide, sans masse d’origine.',
            tranchee,
          ),
        );
      }
      break;
    case 'zero_sans_origine':
      if (masseV2 === null || tranchee) {
        if (!tranchee) raisonsEcart.push('masse_zero_sans_origine');
        anomalies.push(
          anomalie(
            'masse_zero_sans_origine',
            lot,
            identifiant,
            enCause,
            "Masse triée à 0 sans masse d'origine ni clôture : masse inconnue.",
            tranchee,
          ),
        );
      }
      break;
    case 'origine_inferieure':
      anomalies.push(
        anomalie(
          'masse_origine_inferieure',
          lot,
          identifiant,
          enCause,
          "La masse d'origine lue est inférieure à la masse actuelle : masse actuelle gardée.",
          tranchee,
        ),
      );
      break;
    case 'negative':
      anomalies.push(
        anomalie(
          'masse_negative',
          lot,
          identifiant,
          enCause,
          'Masse triée négative : valeur gardée.',
          tranchee,
        ),
      );
      break;
    default:
      break;
  }
  if (
    masseV2 === null &&
    brute !== null &&
    (categorie === 'vide' || categorie === 'zero_sans_origine')
  ) {
    anomalies.push(
      anomalie(
        'a_trier_historique',
        lot,
        identifiant,
        String(brute),
        'Masse brute connue, masse triée inconnue : lot à trier.',
        tranchee,
      ),
    );
  }
  const ajustementG = ajustementReprise(lot.masseTrieeG, masseV2);

  // Fusion.
  let fusionneDans: string | null = null;
  if (cloture === 'Fusionné') {
    const numero = clotureLue?.fusionneDans ?? null;
    fusionneDans = numero === null ? null : contexte.resoudreNumero(numero);
    if (fusionneDans === null) {
      anomalies.push(
        anomalie(
          'fusion_destination_inconnue',
          lot,
          identifiant,
          numero ?? '',
          'Lot fusionné dont le lot de destination est inconnu ou ambigu.',
        ),
      );
    }
  }
  for (const a of lecture.alertes) {
    anomalies.push(
      anomalie(
        'alerte_remarque',
        lot,
        identifiant,
        a,
        'Alerte écrite dans les Remarques : texte gardé.',
      ),
    );
  }

  const lieu = decouperLieu(lot.lieuCollecte, contexte.lieuxDecides);
  if (lieu.regle === 'commune_seule' && /[/,;]/.test(lot.lieuCollecte ?? '')) {
    anomalies.push(
      anomalie(
        'lieu_non_decoupe',
        lot,
        identifiant,
        lot.lieuCollecte ?? '',
        'Lieu de collecte non découpé : à trancher.',
      ),
    );
  }
  const clientScinde = scinderClient(lot.client);

  const stock = ligneVide('TabStock');
  const p = (cle: string, v: string | number | null): void => poser(stock, 'TabStock', cle, v);
  p('identifiant', identifiant);
  p('numeroLot', lot.numeroLot);
  p('espece', lot.espece);
  p('dateReception', lot.dateReception);
  p('commune', lieu.commune);
  p('site', lieu.site);
  p('client', clientScinde.client);
  p('secondClient', clientScinde.second);
  p('collecteur', lot.collecteur);
  p('masseBrute', lot.masseBruteG);
  p('masseTriee', masseV2);
  p(
    'nombreSacs',
    premier(fragments, 'entier', (f) => (f.valeur.type === 'entier' ? f.valeur.n : null)),
  );
  const stockage = fragments.find((f) => f.motif === 'lieu_stockage');
  p('lieuStockage', stockage && stockage.valeur.type === 'texte' ? stockage.valeur.texte : null);
  const ancien = fragments.find((f) => f.motif === 'ancien_numero');
  p('ancienNumero', ancien && ancien.valeur.type === 'texte' ? ancien.valeur.texte : null);
  p('cloture', cloture);
  p('motifCloture', motif);
  p('fusionneDans', fusionneDans);
  p('remarques', lecture.reste);

  const reprise = ligneVide('TabRepriseV1');
  const r = (cle: string, v: string | number | null): void =>
    poser(reprise, 'TabRepriseV1', cle, v);
  r('identifiant', identifiant);
  r('ligneV1', lot.ligne);
  r('numeroLotV1', lot.numeroLot);
  r('remarqueOriginale', lot.remarques);
  r('lieuCollecteV1', lot.lieuCollecte);
  r('clientV1', lot.client);

  const suivi: SuiviLot = {
    ligneV1: lot.ligne,
    numeroLot: lot.numeroLot,
    identifiant,
    espece: lot.espece,
    categorieMasse: categorie,
    masseTrieeV1: lot.masseTrieeG,
    masseOrigineG: masseOrigine,
    masseTrieeV2: masseV2,
    ajustementG,
    cloture,
    motifs: fragments.map((f) => f.motif),
    raisonsEcart,
  };
  return {
    stock,
    reprise,
    fragments,
    suivi,
    anomalies,
    lieu: { ...lieu, valeurV1: lot.lieuCollecte },
    secondClient: clientScinde.second !== null,
  };
}
