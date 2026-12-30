// Modèle de la fiche d'un lot au format v2 (APP-08). Phase 7 (D-10, §15.5) : une seule action
// principale selon le statut (sortie, tri, masse triée), un menu « Autres actions » complet
// (test, sortie de brut, correction, clôture) ; un lot clôturé n'offre que l'annulation de clôture.
import { formaterDate } from '../dates/formater';
import type { ListesV2, LotV2 } from '../modele/typesV2';
import { controlesLot, type ControleLot } from '../stock/controlesLot';
import { cleIdentifiant } from '../stock/identifiant';
import { rangDernierTest } from '../stock/statut';
import type { FamilleStatut, LotCalcule, VueBase } from '../stock/vueLots';

export type ActionFiche = 'enregistrer_sortie' | 'enregistrer_tri' | 'enregistrer_masse_triee';
export type AutreAction =
  'saisir_test' | 'sortie_brut' | 'corriger_masse' | 'cloturer' | 'annuler_cloture';

export const NOTE_CLOTURE_ANNULEE =
  'Cette clôture a été annulée. Pour clôturer à nouveau ce lot, demandez à Tanguy.';

export interface LigneMouvementFiche {
  ligne: number;
  typeLibelle: string;
  date: string | null;
  masseTexte: string;
  entree: boolean;
  brut: boolean;
  detail: string | null;
}

export interface LigneTestFiche {
  ligne: number;
  typeLibelle: 'Comptage' | 'Germination' | string;
  date: string | null;
  valeurTexte: string;
  dernier: boolean;
}

/** Un renseignement enregistré sur le lot ; `ligneLot` désigne le lot à ouvrir (fusion). */
export interface Renseignement {
  libelle: string;
  valeur: string;
  ligneLot?: number;
}

export interface FicheLotV2 {
  ligne: number;
  identifiant: string;
  lot: LotCalcule;
  etiquette: {
    code: string | null;
    numeroGroupe: string;
    espece: string | null;
    lieu: string | null;
    dateReception: string | null;
    tampon: string | null;
    famille: FamilleStatut;
  };
  statut: string;
  restantTexte: string | null;
  masseBruteTexte: string | null;
  masseTrieeTexte: string | null;
  grainesTexte: string | null;
  sortiBrutTexte: string | null;
  actionPrincipale: ActionFiche | null;
  autresActions: readonly AutreAction[];
  texteSansAction: string | null;
  noteCloture: string | null;
  mouvements: readonly LigneMouvementFiche[];
  tests: readonly LigneTestFiche[];
  controles: readonly ControleLot[];
  renseignements: readonly Renseignement[];
}

const fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });
const fmtGraines = new Intl.NumberFormat('fr-FR');
const fmtTaux = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

const TAMPONS: Readonly<Record<string, string>> = {
  'À trier': 'À TRIER',
  'Masse inconnue': 'MASSE INCONNUE',
  Épuisé: 'ÉPUISÉ',
  'Épuisé (historique)': 'ÉPUISÉ',
  Éliminé: 'ÉLIMINÉ',
  Fusionné: 'FUSIONNÉ',
  Introuvable: 'INTROUVABLE',
};

const majuscule = (s: string): string => (s === '' ? s : s.charAt(0).toUpperCase() + s.slice(1));
const gramme = (x: number | null): string | null => (x === null ? null : `${fmt.format(x)} g`);

function actions(lc: LotCalcule): {
  principale: ActionFiche | null;
  autres: readonly AutreAction[];
  texte: string | null;
} {
  const cloturable: readonly AutreAction[] = lc.lot.cloture === null ? ['cloturer'] : [];
  switch (lc.statut) {
    case 'Disponible':
      return {
        principale: 'enregistrer_sortie',
        autres: ['saisir_test', 'corriger_masse', ...cloturable],
        texte: null,
      };
    case 'Épuisé': {
      const dates = lc.mouvements.map((m) => m.date).filter((d): d is number => d !== null);
      const recente = dates.length === 0 ? null : formaterDate(Math.max(...dates));
      return {
        principale: null,
        autres: ['saisir_test', 'corriger_masse', ...cloturable],
        texte: recente === null ? 'Lot épuisé.' : `Lot épuisé le ${recente}`,
      };
    }
    case 'À trier':
      return {
        principale: 'enregistrer_tri',
        autres: ['saisir_test', 'sortie_brut', ...cloturable],
        texte: null,
      };
    case 'Masse inconnue':
      return {
        principale: 'enregistrer_masse_triee',
        autres: ['saisir_test', ...cloturable],
        texte: null,
      };
    default:
      return {
        principale: null,
        autres: ['annuler_cloture'],
        texte: `Lot clôturé : ${lc.statut}.`,
      };
  }
}

/** Ligne du seul lot portant cet identifiant (rogné, sans casse), autre que le lot affiché. */
function lotDesigne(vue: VueBase, identifiant: string, ligneAffichee: number): number | undefined {
  const trouves = vue.parCle.get(cleIdentifiant(identifiant.trim())) ?? [];
  const seul = trouves.length === 1 ? trouves[0]! : null;
  return seul === null || seul.ligne === ligneAffichee ? undefined : seul.ligne;
}

/** Ce qui est enregistré sur le lot et ne se lit nulle part ailleurs, vides exclus (D-01, D-02). */
function renseignementsDuLot(vue: VueBase, lot: LotV2): Renseignement[] {
  const champs: readonly (readonly [string, string | null])[] = [
    ['Client', lot.client],
    ['Second client', lot.secondClient],
    ['Collecteur', lot.collecteur],
    ['Nombre de sacs', lot.nombreSacs === null ? null : fmt.format(lot.nombreSacs)],
    ['Lieu de stockage', lot.lieuStockage],
    ['Date de tri', formaterDate(lot.dateTri)],
    ['Ancien numéro', lot.ancienNumero],
    ['Clôture', lot.cloture],
    ['Motif', lot.motifCloture],
    ['Date de clôture', formaterDate(lot.dateCloture)],
    ['Fusionné dans', lot.fusionneDans],
    ['Clôture annulée le', formaterDate(lot.clotureAnnulee)],
    ['Remarques', lot.remarques],
  ];
  return champs.flatMap(([libelle, valeur]) => {
    if (valeur === null || valeur.trim() === '') return [];
    const ligneLot = libelle === 'Fusionné dans' ? lotDesigne(vue, valeur, lot.ligne) : undefined;
    return [ligneLot === undefined ? { libelle, valeur } : { libelle, valeur, ligneLot }];
  });
}

/** Lignes des tests retenus par les calculs, une par type au plus (D-16). */
function lignesRetenues(lc: LotCalcule): ReadonlySet<number> {
  // Le calcul travaille dans l'ordre du classeur, l'affichage du plus récent au plus ancien.
  const classeur = [...lc.tests].sort((a, b) => a.ligne - b.ligne);
  const lignes = new Set<number>();
  for (const type of ['comptage', 'germination'] as const) {
    const rang = rangDernierTest(
      classeur.map((t) => ({
        identifiant: t.identifiant,
        date: t.date,
        type: t.type,
        valeur: type === 'comptage' ? t.grainesParGramme : t.tauxGermination,
      })),
      type,
    );
    if (rang !== null) lignes.add(classeur[rang]!.ligne);
  }
  return lignes;
}

export function construireFicheLot(
  vue: VueBase,
  listes: ListesV2,
  ligne: number,
): FicheLotV2 | null {
  const lc = vue.parLigne.get(ligne);
  if (lc === undefined) return null;
  const { lot } = lc;
  const a = actions(lc);

  const mouvements: LigneMouvementFiche[] = lc.mouvements.map((m) => {
    const masse = m.masseG;
    return {
      ligne: m.ligne,
      typeLibelle: majuscule(m.typeMouvement ?? ''),
      date: formaterDate(m.date),
      masseTexte:
        masse === null
          ? '—'
          : masse > 0
            ? `− ${fmt.format(masse)} g`
            : masse < 0
              ? `+ ${fmt.format(-masse)} g`
              : `${fmt.format(0)} g`,
      entree: masse !== null && masse < 0,
      brut: m.porteSur?.toLowerCase() === 'brut',
      detail: m.destination ?? m.remarques,
    };
  });

  const retenues = lignesRetenues(lc);
  const tests: LigneTestFiche[] = lc.tests.map((t) => {
    const type = (t.type ?? '').toLowerCase();
    const valeur = type === 'germination' ? t.tauxGermination : t.grainesParGramme;
    const valeurTexte =
      valeur === null
        ? '—'
        : type === 'germination'
          ? `${fmtTaux.format(valeur * 100)} %`
          : `${fmt.format(valeur)} gr/g`;
    return {
      ligne: t.ligne,
      typeLibelle: majuscule(type === 'germination' ? 'germination' : (t.type ?? '')),
      date: formaterDate(t.date),
      valeurTexte,
      dernier: retenues.has(t.ligne),
    };
  });

  const lieu = [lot.commune, lot.site].filter((x): x is string => x !== null && x !== '');
  return {
    ligne,
    identifiant: lot.identifiant,
    lot: lc,
    etiquette: {
      code: lc.code,
      numeroGroupe: lc.numeroGroupe,
      espece: lot.espece,
      lieu: lieu.length === 0 ? null : lieu.join(' · '),
      dateReception: formaterDate(lot.dateReception),
      tampon: TAMPONS[lc.statut] ?? null,
      famille: lc.famille,
    },
    statut: lc.statut,
    restantTexte: gramme(lc.restantG),
    masseBruteTexte: gramme(lot.masseBruteG),
    masseTrieeTexte: gramme(lot.masseTrieeG),
    grainesTexte:
      lc.grainesDisponibles === null || lc.famille === 'epuise' || lc.famille === 'cloture'
        ? null
        : `≈ ${fmtGraines.format(lc.grainesDisponibles)} graines`,
    sortiBrutTexte: lc.sortiBrutG !== 0 ? `sorti du brut : ${fmt.format(lc.sortiBrutG)} g` : null,
    actionPrincipale: a.principale,
    autresActions: a.autres,
    texteSansAction: a.texte,
    noteCloture: lot.clotureAnnulee !== null ? NOTE_CLOTURE_ANNULEE : null,
    mouvements,
    tests,
    controles: controlesLot(lc, listes),
    renseignements: renseignementsDuLot(vue, lot),
  };
}
