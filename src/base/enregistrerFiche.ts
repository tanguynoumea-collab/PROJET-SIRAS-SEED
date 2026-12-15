// Enregistrement d'une fiche validée : une fiche à la fois, après un journal d'intention.
// Ordre : journal (statut « enregistrement ») -> ajouterLigne -> depot.enregistrer -> depot.charger
// -> rattachement de la photo -> statut « enregistree ». `ajouterLigne` est le seul chemin d'écriture
// dans TabStock. Une fiche « enregistrement » n'est résolue que par la base relue : reprise au
// démarrage ou « Vérifier dans la base ». `reprendreFiches` ne s'appuie que sur le journal (numéro,
// espèce et date réellement écrits), jamais sur le texte saisi. Jamais de revalidation d'une fiche
// à l'issue incertaine (D-05) ; le journal d'un échec certain est conservé (D-06).
// 04.2 : l'issue incertaine ne se tranche « absent » que sur une base confirmée au moins aussi
// récente que le journal (D-02) ; une fiche à journal dont le lot est déjà en base n'est jamais
// réécrite (D-03) ; seules les transitions depuis « enregistrement » passent la garde de stockage (D-04).
// 04.3 : la fiche est relue hors cache avant son journal ; une fiche enregistrée ailleurs rend
// deja_traitee (D-02) ; la remise à valider ne touche qu'un document portant son propre journal (D-03).
// 07.2 D-02 : une fiche n'est conclue par son journal que si le lot relu porte son identifiant et ses valeurs (ligneRelueConforme).
// 07.4 D-02 : avant de conclure une fiche par son journal, le document photos/<clé> ne doit pas désigner une autre fiche (lireRattachementPhoto).
// 07.3 D-01, 07.4 D-01 : une seule règle de rapprochement (lotEcritParLeJournal), sans mode : mode fiche de ligneRelueConforme pour toutes les fiches.
// 07.5 D-01 : si photos/<clé> désigne une autre fiche, la fiche est conclue quand la ligne porte exactement ses valeurs (mode 'ajout') : la photo avait été posée à tort.
// 04.5 D-02 : `reexaminerFiches` remet à valider une fiche enregistrée dont le lot a disparu après
// un remplacement de version sans enregistrement.
import { ENTETES_V2 } from '../domaine/modele/colonnesV2';
import type { ValeurCellule } from '../domaine/modele/types';
import { controlerReception } from '../domaine/controles/controlerReception';
import { cleIdentifiant } from '../domaine/stock/identifiant';
import { ErreurEcriture } from '../domaine/xlsx/cellules';
import { ajouterLignes } from '../domaine/xlsx/ajouterLignes';
import { ligneRelueConforme } from '../domaine/xlsx/ecritureRetrouvee';
import {
  ErreurDepot,
  MESSAGES_DEPOT,
  MESSAGE_BASE_EN_REPLI,
  MESSAGE_LIGNES_EPUISEES,
  MESSAGE_TESTS_EPUISES,
  MESSAGE_VERROU,
  refusDepuisErreurEcriture,
  type ProfilRefusEcriture,
} from './erreurs';
import {
  CODE_JOURNAL_DIFFERENT,
  type DepotReception,
  type ErreurFicheStockee,
  type FicheReception,
} from './reception';
import type { BaseChargee, Depot, VersionBase } from './types';

export type CodeRefus =
  | 'controle'
  | 'numero_change'
  | 'lignes_epuisees'
  | 'cellule_non_vide'
  | 'colonne_formule'
  | 'integrite'
  | 'relecture'
  | 'base_modifiee'
  | 'verrou_occupe'
  | 'lecture_seule'
  | 'injoignable'
  | 'capacite_absente'
  | 'a_verifier'
  | 'base_en_repli'
  | 'deja_traitee';

export type IssueEnregistrement =
  | {
      type: 'enregistree';
      fiche: FicheReception;
      /** null : écriture faite, relecture à refaire (D-03). */
      base: BaseChargee | null;
      numeroLot: string;
      ligne: number;
      photoAttachee: boolean;
    }
  | {
      type: 'refusee';
      code: CodeRefus;
      message: string;
      fiche: FicheReception;
      numeroPropose?: string;
    };

export { MESSAGE_VERROU, MESSAGE_LIGNES_EPUISEES, MESSAGE_TESTS_EPUISES } from './erreurs';
const PROFIL_FICHE: ProfilRefusEcriture<
  'lignes_epuisees' | 'cellule_non_vide' | 'colonne_formule' | 'integrite' | 'relecture'
> = {
  lignesEpuisees: (e) =>
    e.message.includes('TabTests') ? MESSAGE_TESTS_EPUISES : MESSAGE_LIGNES_EPUISEES,
  codesExposes: new Set(['cellule_non_vide', 'colonne_formule', 'integrite', 'relecture']),
};
export const MESSAGE_INTERROMPU =
  "La connexion a été coupée pendant l'enregistrement : la fiche est peut-être déjà dans la base. Touchez « Vérifier dans la base ».";
export const MESSAGE_A_VERIFIER =
  'Cette fiche est peut-être déjà enregistrée : touchez « Vérifier dans la base » avant toute autre action.';
export const MESSAGE_NON_ENREGISTREE =
  "Impossible de joindre votre base : la fiche n'a pas été enregistrée. Réessayez.";

/** Code posé dans erreurLecture d'une fiche remise à valider après un retour de version (04.5 D-02). */
export const CODE_LOT_ABSENT_APRES_RETOUR = 'lot_absent_apres_retour';
export const MESSAGE_LOT_ABSENT_APRES_RETOUR =
  "Ce lot n'est plus dans la base après le retour à une version précédente. Vérifiez la fiche et validez-la à nouveau.";

export const MESSAGE_DEJA_TRAITEE =
  'Cette fiche a déjà été enregistrée depuis un autre appareil. La base va être relue.';

export const MESSAGE_NUMERO_PRIS =
  "Un autre lot porte déjà ce numéro : cette fiche n'a pas été ajoutée. Vérifiez le numéro puis validez-la à nouveau.";

export interface DependancesEnregistrement {
  depot: Depot;
  reception: DepotReception;
  base: BaseChargee;
  horloge: () => Date;
  numerosFile: readonly string[];
}

const texteDe = (v: ValeurCellule | undefined): string | null =>
  v !== undefined && v.type === 'texte' ? v.valeur : null;

/**
 * Échec certain : rien n'a été écrit. Le journal est gardé pour la traçabilité ;
 * seul le statut compte pour la reprise (D-06).
 */
async function remettreAValider(
  fiche: FicheReception,
  reception: DepotReception,
): Promise<{ fiche: FicheReception; dejaTraitee: boolean }> {
  const remise: FicheReception = { ...fiche, statut: 'a_valider' };
  try {
    await reception.ecrire(remise, {
      depuisEnregistrement: true,
      journalAttendu: fiche.journal?.debuteLe ?? null,
    });
  } catch (e) {
    // Le document porte un autre journal ou une autre issue : il n'est pas touché (D-03).
    if ((e as { code?: unknown }).code === CODE_JOURNAL_DIFFERENT) {
      return { fiche: (e as ErreurFicheStockee).document ?? fiche, dejaTraitee: true };
    }
    // Sinon le document garde « enregistrement » : la reprise au démarrage le remettra à valider.
  }
  return { fiche: remise, dejaTraitee: false };
}

export type JournalFiche = NonNullable<FicheReception['journal']>;

/** Forme minimale d'un lot pour retrouver celui d'un journal (lots v1 et v2 conviennent). */
export interface LotPourJournal {
  ligne: number;
  numeroLot: string | null;
  espece: string | null;
  dateReception: number | null;
  identifiant?: string;
}

/**
 * Le lot est cherché par le journal seul : l'identifiant s'il est posé (format 2), sinon numéro
 * retenu, espèce écrite et date de réception écrite.
 */
function lotDuJournal<L extends LotPourJournal>(
  lots: readonly L[],
  journal: JournalFiche,
): L | undefined {
  const identifiant = journal.identifiant;
  if (identifiant !== undefined) {
    const cle = cleIdentifiant(identifiant);
    return lots.find((l) => l.identifiant !== undefined && cleIdentifiant(l.identifiant) === cle);
  }
  return lots.find(
    (l) =>
      l.numeroLot === journal.numeroRetenu &&
      l.espece === journal.especeEcrite &&
      l.dateReception === journal.dateReceptionSerie,
  );
}

type LotsV2 = BaseChargee['classeurV2']['lots'];

/**
 * Seule règle de rapprochement de la réception, sans mode (07.2 D-02, 07.3 D-01, 07.4 D-01) :
 * le lot porte l'identifiant du journal et les valeurs TabStock que la fiche a écrites, et toute
 * autre colonne de saisie y est vide, sauf celles que les gestes complètent (ligneRelueConforme,
 * mode 'fiche'). Elle vaut pour la reprise, la revalidation, la collision et lotEnregistreAbsent.
 * Aucune retouche faite hors app n'existe : la base vit dans l'app, le secours refuse un export
 * modifié (signature), un retour de version ne restaure qu'une version écrite par l'app, une mise
 * à jour ne touche pas la base, et l'écriture ne complète que les colonnes complétables. Une
 * colonne non écrite et non complétable remplie désigne donc le lot d'une autre fiche.
 * Journal antérieur à 07.2 (sans valeursStock) : règle de l'identifiant seul.
 */
function lotEcritParLeJournal(lots: LotsV2, journal: JournalFiche): LotsV2[number] | undefined {
  const lot = lotDuJournal(lots, journal);
  if (lot === undefined || journal.valeursStock === undefined) return lot;
  return ligneRelueConforme('TabStock', lot, journal.valeursStock, 'fiche') ? lot : undefined;
}

/** 07.2 D-03 : l'identifiant du journal est en base, mais sur un lot aux autres valeurs. */
export function journalEnCollision(journal: JournalFiche, lots: LotsV2): boolean {
  return (
    lotDuJournal(lots, journal) !== undefined && lotEcritParLeJournal(lots, journal) === undefined
  );
}

function trouverLotDuJournal(base: BaseChargee, journal: JournalFiche) {
  return lotEcritParLeJournal(base.classeurV2.lots, journal);
}

/**
 * Fiche « enregistree » à journal dont le lot n'est plus retrouvé par la règle unique
 * (lotEcritParLeJournal, 07.4 D-01). Sert au réexamen après un retour de version, aux « restées »
 * et au compte des fiches à revalider. Reste synchrone : la photo n'y est pas lue (07.4 D-02).
 * Limite connue : une fiche « enregistree » presque vide dont le lot est repris par une Y qui ne
 * diffère d'elle que par des colonnes complétables n'est pas détectée ici (décision du CONTEXT).
 */
export function lotEnregistreAbsent(fiche: FicheReception, lots: LotsV2): boolean {
  return (
    fiche.statut === 'enregistree' &&
    fiche.journal !== null &&
    lotEcritParLeJournal(lots, fiche.journal) === undefined
  );
}

/** Clé du document photos/ d'une fiche : celle de rattacherPhoto (identifiant, sinon numéro). */
function clePhoto(journal: JournalFiche): string {
  return journal.identifiant ?? journal.numeroRetenu;
}

/**
 * 07.4 D-02, 07.5 D-01 : seconde preuve avant de conclure une fiche par son journal. La ligne seule ne
 * distingue pas une masse triée écrite par un tri de celle écrite par une autre fiche (DS2-11) ;
 * le document photos/<clé> dit à quelle fiche le lot appartient.
 * - 'autre_fiche' : il désigne une autre fiche et la ligne du lot ne porte pas exactement les
 *   valeurs de cette fiche : c'est une collision (ni conclusion ni photo) ;
 * - 'libre' : absent, sans ficheId (document antérieur) ou de cette fiche ; ou d'une autre fiche
 *   alors que la ligne porte exactement les valeurs écrites par cette fiche (07.5 D-01,
 *   ligneRelueConforme en mode 'ajout', colonnes complétables comprises) : elle explique toute
 *   la ligne, la photo a été posée à tort, conclureEnregistree la re-rattache ;
 * - 'panne' : lecture impossible, on ne conclut pas (une panne ne produit jamais de conclusion).
 * Limite connue : (a) une fiche Y saisie à la main (« Saisir à la main », sans photo) ne pose
 * aucun document photos/ : une fiche presque vide peut encore être conclue sur son lot quand il
 * ne diffère d'elle que par des colonnes complétables ; (b) une fiche X déjà « enregistree »,
 * presque vide, dont le lot est repris par une Y qui ne diffère que par des colonnes
 * complétables n'est pas détectée par lotEnregistreAbsent, qui reste synchrone sans lecture de
 * la photo.
 * Journal sans valeursStock (antérieur à 07.2) : pas de départage. Le départage ne lit ni
 * n'écrit rien de plus dans db.
 * 07.5 D-02, limite connue : si le lot a reçu un geste (tri, clôture) après qu'une autre fiche
 * y a posé sa photo à tort, et avant la reprise, la ligne n'est plus conforme en mode 'ajout' :
 * la fiche revient « à valider » comme en 07.4. La ligne seule ne distingue plus les deux
 * fiches dans ce cas. Deux fiches aux valeurs strictement identiques sont indiscernables par la
 * ligne et traitées comme un seul lot (déjà le cas avant 07.4).
 */
async function preuveParLaPhoto(
  fiche: FicheReception,
  journal: JournalFiche,
  lot: LotsV2[number],
  reception: DepotReception,
): Promise<'libre' | 'autre_fiche' | 'panne'> {
  let document: { ficheId?: string } | null;
  try {
    document = await reception.lireRattachementPhoto(clePhoto(journal));
  } catch {
    return 'panne';
  }
  if (document?.ficheId === undefined || document.ficheId === fiche.id) return 'libre';
  // 07.5 D-01 : départage par la ligne, sur le lot déjà en mémoire. Deux fiches ne sont toutes
  // deux conformes en mode 'ajout' que si elles portent exactement les mêmes valeurs, donc le même lot.
  return journal.valeursStock !== undefined &&
    ligneRelueConforme('TabStock', lot, journal.valeursStock, 'ajout')
    ? 'libre'
    : 'autre_fiche';
}

/**
 * Le lot du journal est dans la base : photo rattachée au mieux, statut « enregistree ».
 * Si la photo ne se rattache pas, la fiche est rendue telle quelle (rattrapée au prochain démarrage).
 */
async function conclureEnregistree(
  fiche: FicheReception,
  journal: JournalFiche,
  lot: { ligne: number },
  base: BaseChargee,
  reception: DepotReception,
): Promise<FicheReception> {
  let photoAttachee = fiche.photo === null;
  if (fiche.photo !== null) {
    try {
      await reception.rattacherPhoto(clePhoto(journal), fiche.photo.assetId, fiche.id);
      photoAttachee = true;
    } catch {
      return fiche;
    }
  }
  const finale: FicheReception = {
    ...fiche,
    statut: 'enregistree',
    resultat: {
      numeroLot: journal.numeroRetenu,
      ligne: lot.ligne,
      seqBase: base.seq,
      enregistreLe: base.version.enregistreLe,
      photoAttachee,
    },
  };
  try {
    await reception.ecrire(finale);
    return finale;
  } catch {
    return fiche;
  }
}

export async function enregistrerFiche(
  fiche: FicheReception,
  deps: DependancesEnregistrement,
): Promise<IssueEnregistrement> {
  const { depot, reception, base, horloge, numerosFile } = deps;
  const refus = (
    code: CodeRefus,
    message: string,
    f: FicheReception,
    numeroPropose?: string,
  ): IssueEnregistrement => ({
    type: 'refusee',
    code,
    message,
    fiche: f,
    ...(numeroPropose !== undefined ? { numeroPropose } : {}),
  });

  // Une fiche à l'issue incertaine ne se revalide jamais : seule la base relue la résout (D-05).
  if (fiche.statut === 'enregistrement') return refus('a_verifier', MESSAGE_A_VERIFIER, fiche);
  if (fiche.statut === 'enregistree') return refus('deja_traitee', MESSAGE_DEJA_TRAITEE, fiche);
  if (base.repli) return refus('base_en_repli', MESSAGE_BASE_EN_REPLI, fiche);
  const v2 = base.classeurV2;

  // D-02 : relecture hors cache du document avant toute écriture. Une fiche conclue ailleurs, ou
  // reprise par un autre journal, n'est jamais réécrite.
  const documentDejaTraite = async (): Promise<IssueEnregistrement | null> => {
    let stocke: FicheReception | null;
    try {
      stocke = await reception.lireHorsCache(fiche.id);
    } catch {
      return refus('injoignable', MESSAGE_NON_ENREGISTREE, fiche);
    }
    if (stocke?.statut === 'enregistree') {
      return refus('deja_traitee', MESSAGE_DEJA_TRAITEE, stocke);
    }
    if (
      stocke?.statut === 'enregistrement' &&
      (stocke.journal?.debuteLe ?? null) !== (fiche.journal?.debuteLe ?? null)
    ) {
      return refus('deja_traitee', MESSAGE_DEJA_TRAITEE, stocke);
    }
    return null;
  };

  // D-03 : une fiche à journal est cherchée dans la base avant toute écriture.
  if (fiche.journal !== null) {
    if (!base.confirmee) return refus('injoignable', MESSAGE_NON_ENREGISTREE, fiche);
    const dejaLa = trouverLotDuJournal(base, fiche.journal);
    if (dejaLa !== undefined) {
      const dejaTraite = await documentDejaTraite();
      if (dejaTraite !== null) return dejaTraite;
      // 07.4 D-02 : le document photos/ ne doit pas désigner une autre fiche.
      const preuve = await preuveParLaPhoto(fiche, fiche.journal, dejaLa, reception);
      if (preuve === 'panne') return refus('injoignable', MESSAGE_NON_ENREGISTREE, fiche);
      if (preuve === 'libre') {
        const finale = await conclureEnregistree(fiche, fiche.journal, dejaLa, base, reception);
        return {
          type: 'enregistree',
          fiche: finale,
          base,
          numeroLot: fiche.journal.numeroRetenu,
          ligne: dejaLa.ligne,
          photoAttachee: finale.resultat?.photoAttachee ?? false,
        };
      }
      // 'autre_fiche' : collision (photo d'une autre fiche, ligne non expliquée par celle-ci), la fiche retourne au contrôle, qui lui donne un autre numéro.
    }
  }

  // 1. Contrôle sur la base à jour : le numéro proposé est recalculé ici, jamais à la lecture.
  const controle = controlerReception(fiche.saisie, {
    listes: v2.listes,
    lots: v2.lots,
    numerosFile,
    aujourdhui: horloge(),
  });
  if (!controle.pret) {
    const premiere = controle.problemes.find((p) => p.gravite === 'erreur');
    return refus('controle', premiere?.message ?? 'La fiche contient des erreurs.', fiche);
  }

  const affiche = (fiche.saisie.textes.numeroLot ?? '').trim();
  if (
    fiche.saisie.origineNumero === 'propose' &&
    affiche !== '' &&
    controle.numeroLot !== null &&
    affiche !== controle.numeroLot
  ) {
    const nouvelle: FicheReception = {
      ...fiche,
      saisie: {
        ...fiche.saisie,
        textes: { ...fiche.saisie.textes, numeroLot: controle.numeroLot },
      },
    };
    return refus(
      'numero_change',
      `Le numéro ${affiche} n'est plus disponible : ${controle.numeroLot} est proposé à la place.`,
      nouvelle,
      controle.numeroLot,
    );
  }

  const ligneLibre = v2.premiereLigneLibre.TabStock;
  if (ligneLibre === null || ligneLibre > v2.schemas.TabStock.derniereLigne) {
    return refus('lignes_epuisees', MESSAGE_LIGNES_EPUISEES, fiche);
  }
  const nbTests = controle.valeurs.tests.length;
  if (nbTests > 0) {
    const libreTests = v2.premiereLigneLibre.TabTests;
    if (libreTests === null || libreTests + nbTests - 1 > v2.schemas.TabTests.derniereLigne) {
      return refus('lignes_epuisees', MESSAGE_TESTS_EPUISES, fiche);
    }
  }

  // 2. Journal d'intention : ce qui va réellement être écrit, avant tout upload.
  const numeroRetenu = texteDe(controle.valeurs.stock[ENTETES_V2.TabStock.numeroLot]);
  const especeEcrite = texteDe(controle.valeurs.stock[ENTETES_V2.TabStock.espece]);
  const dateValeur = controle.valeurs.stock[ENTETES_V2.TabStock.dateReception];
  if (
    numeroRetenu === null ||
    controle.identifiant === null ||
    especeEcrite === null ||
    dateValeur === undefined ||
    dateValeur.type !== 'date'
  ) {
    return refus(
      'controle',
      'Le numéro, l’espèce et la date de réception sont obligatoires.',
      fiche,
    );
  }
  const enCours: FicheReception = {
    ...fiche,
    statut: 'enregistrement',
    journal: {
      numeroRetenu,
      especeEcrite,
      dateReceptionSerie: dateValeur.serie,
      seqAvant: base.seq,
      debuteLe: horloge().toISOString(),
      identifiant: controle.identifiant,
      valeursStock: controle.valeurs.stock,
    },
  };
  const dejaTraite = await documentDejaTraite();
  if (dejaTraite !== null) return dejaTraite;
  try {
    await reception.ecrire(enCours);
  } catch {
    return refus(
      'injoignable',
      'Impossible de joindre votre base. Vérifiez la connexion puis réessayez.',
      fiche,
    );
  }

  const refusApresRemise = async (
    code: CodeRefus,
    message: string,
  ): Promise<IssueEnregistrement> => {
    const r = await remettreAValider(enCours, reception);
    return r.dejaTraitee
      ? refus('deja_traitee', MESSAGE_DEJA_TRAITEE, r.fiche)
      : refus(code, message, r.fiche);
  };

  // 3. Ligne de TabStock, colonnes de saisie seulement.
  let octets: Uint8Array;
  let ligne: number;
  try {
    const ajout = await ajouterLignes(base.octets, [
      { table: 'TabStock', valeurs: controle.valeurs.stock },
      ...controle.valeurs.tests.map((valeurs) => ({ table: 'TabTests' as const, valeurs })),
    ]);
    octets = ajout.bytes;
    ligne = ajout.lignes.TabStock[0]!;
  } catch (e) {
    if (e instanceof ErreurEcriture) {
      const r = refusDepuisErreurEcriture(e, PROFIL_FICHE);
      return refusApresRemise(r.code, r.message);
    }
    await remettreAValider(enCours, reception);
    throw e;
  }

  // 4. Base : atomique pour le dépôt. Un échec incertain (connexion perdue) laisse la fiche en
  //    « enregistrement » : la reprise la retrouvera dans la base par son journal.
  let version: VersionBase;
  try {
    version = await depot.enregistrer(octets, { seqCharge: base.seq, origine: 'ecriture' });
  } catch (e) {
    const code = e instanceof ErreurDepot ? e.code : 'issue_inconnue';
    if (code === 'base_modifiee') {
      return refusApresRemise('base_modifiee', MESSAGES_DEPOT.base_modifiee);
    }
    if (code === 'verrou_occupe') return refusApresRemise('verrou_occupe', MESSAGE_VERROU);
    if (code === 'lecture_seule') {
      return refusApresRemise('lecture_seule', MESSAGES_DEPOT.lecture_seule);
    }
    if (code === 'capacite_absente') {
      return refusApresRemise('capacite_absente', MESSAGES_DEPOT.capacite_absente);
    }
    if (code === 'verification') return refusApresRemise('integrite', MESSAGES_DEPOT.verification);
    if (code === 'issue_inconnue') return refus('injoignable', MESSAGE_INTERROMPU, enCours);
    // Tout autre code est certain : rien n'a été écrit.
    return refusApresRemise('injoignable', MESSAGE_NON_ENREGISTREE);
  }

  // 5. Base relue : le prochain seqCharge, l'index et les compteurs en dépendent.
  // D-03 : une relecture ratée ou repliée ne remplace jamais la base du store.
  let nouvelle: BaseChargee | null;
  try {
    const relue = await depot.charger();
    nouvelle = relue.repli || !relue.confirmee ? null : relue;
  } catch {
    nouvelle = null;
  }

  // 6. Photo rattachée au lot. Échec : le lot est écrit, la photo se rattrape au démarrage.
  const resultat = {
    numeroLot: numeroRetenu,
    ligne,
    seqBase: version.seq,
    enregistreLe: horloge().toISOString(),
    photoAttachee: false,
  };
  let photoAttachee = fiche.photo === null;
  if (fiche.photo !== null) {
    try {
      await reception.rattacherPhoto(controle.identifiant, fiche.photo.assetId, fiche.id);
      photoAttachee = true;
    } catch {
      return {
        type: 'enregistree',
        fiche: { ...enCours, resultat },
        base: nouvelle,
        numeroLot: numeroRetenu,
        ligne,
        photoAttachee: false,
      };
    }
  }

  // 7. Statut final. Un échec ici est sans gravité : rattrapé au démarrage.
  const finale: FicheReception = {
    ...enCours,
    statut: 'enregistree',
    resultat: { ...resultat, photoAttachee },
  };
  try {
    await reception.ecrire(finale);
  } catch {
    // rattrapé par reprendreFiches
  }
  return {
    type: 'enregistree',
    fiche: finale,
    base: nouvelle,
    numeroLot: numeroRetenu,
    ligne,
    photoAttachee,
  };
}

/**
 * Au démarrage, après chargement de la base : résout les fiches « enregistrement ».
 * Le lot est cherché par le journal : identifiant et valeurs écrites (07.2 D-02), jamais le texte saisi.
 */
export async function reprendreFiches(
  fiches: readonly FicheReception[],
  base: BaseChargee,
  reception: DepotReception,
): Promise<FicheReception[]> {
  // Repli : impossible de conclure, rien n'est rattaché ni remis (D-02).
  if (base.repli) return [...fiches];
  const resultat: FicheReception[] = [];
  for (const fiche of fiches) {
    if (fiche.statut !== 'enregistrement') {
      resultat.push(fiche);
      continue;
    }
    const journal = fiche.journal;
    let lot = journal === null ? undefined : trouverLotDuJournal(base, journal);
    if (journal !== null && lot !== undefined) {
      // 07.4 D-02 : une panne ne conclut pas, la fiche sera reprise plus tard ; un document d'une
      // autre fiche, sur une ligne que la fiche n'explique pas entièrement (07.5 D-01), est une collision : la fiche revient « a_valider » (garde de fraîcheur incluse).
      const preuve = await preuveParLaPhoto(fiche, journal, lot, reception);
      if (preuve === 'panne') {
        resultat.push(fiche);
        continue;
      }
      if (preuve === 'autre_fiche') lot = undefined;
    }
    if (journal === null || lot === undefined) {
      // seq > seqAvant, ou seq === seqAvant lu hors cache : seule une base confirmée et assez
      // récente permet de conclure « absent » (D-02).
      if (journal !== null && !(base.confirmee && base.seq >= journal.seqAvant)) {
        resultat.push(fiche);
        continue;
      }
      const remise: FicheReception =
        journal === null
          ? { ...fiche, statut: 'a_valider', journal: null }
          : { ...fiche, statut: 'a_valider' };
      try {
        await reception.ecrire(remise, {
          depuisEnregistrement: true,
          journalAttendu: journal?.debuteLe ?? null,
        });
        resultat.push(remise);
      } catch (e) {
        // Document repris ailleurs : on rend le document réellement stocké (D-03).
        resultat.push(
          (e as { code?: unknown }).code === CODE_JOURNAL_DIFFERENT
            ? ((e as ErreurFicheStockee).document ?? fiche)
            : fiche,
        );
      }
      continue;
    }
    resultat.push(await conclureEnregistree(fiche, journal, lot, base, reception));
  }
  return resultat;
}

/**
 * 04.5 D-02 : après un remplacement de version sans enregistrement ; une fiche enregistrée dont le
 * lot n'est plus dans la base repasse à valider avec son message. Les fiches « enregistrement » sont
 * traitées comme au démarrage (reprendreFiches) ; les autres sont rendues telles quelles.
 */
export async function reexaminerFiches(
  fiches: readonly FicheReception[],
  base: BaseChargee,
  reception: DepotReception,
): Promise<FicheReception[]> {
  const reprises = await reprendreFiches(fiches, base, reception);
  // Repli ou base non confirmée : impossible de conclure « absent ».
  if (base.repli || !base.confirmee) return reprises;
  const resultat: FicheReception[] = [];
  for (const f of reprises) {
    // Garde de fraîcheur : une base plus ancienne que le journal ne permet jamais de conclure.
    if (
      !lotEnregistreAbsent(f, base.classeurV2.lots) ||
      f.journal === null ||
      base.seq < f.journal.seqAvant
    ) {
      resultat.push(f);
      continue;
    }
    const remise: FicheReception = {
      ...f,
      statut: 'a_valider',
      resultat: null,
      erreurLecture: CODE_LOT_ABSENT_APRES_RETOUR,
    };
    try {
      await reception.ecrire(remise, {
        depuisEnregistree: true,
        journalAttendu: f.journal.debuteLe,
      });
      resultat.push(remise);
    } catch (e) {
      // Document repris ailleurs : on rend le document stocké ; sinon rattrapé au prochain réexamen.
      resultat.push(
        (e as { code?: unknown }).code === CODE_JOURNAL_DIFFERENT
          ? ((e as ErreurFicheStockee).document ?? f)
          : f,
      );
    }
  }
  return resultat;
}
