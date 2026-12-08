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
import { ENTETES_STOCK } from '../domaine/modele/colonnes';
import type { ValeurCellule } from '../domaine/modele/types';
import { controlerFiche } from '../domaine/controles/controlerFiche';
import { ErreurEcriture } from '../domaine/xlsx/ecriture';
import { ajouterLigne } from '../domaine/xlsx/ajouterLigne';
import { ErreurDepot, MESSAGES_DEPOT, MESSAGE_BASE_EN_REPLI } from './erreurs';
import type { FicheReception, DepotReception } from './reception';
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
  | 'base_en_repli';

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

export const MESSAGE_LIGNES_EPUISEES =
  "Toutes les lignes préparées du Stock sont remplies : demandez à Tanguy d'en ajouter.";
export const MESSAGE_VERROU = 'Un autre onglet enregistre, réessayez dans une minute.';
export const MESSAGE_INTERROMPU =
  "La connexion a été coupée pendant l'enregistrement : la fiche est peut-être déjà dans la base. Touchez « Vérifier dans la base ».";
export const MESSAGE_A_VERIFIER =
  'Cette fiche est peut-être déjà enregistrée : touchez « Vérifier dans la base » avant toute autre action.';
export const MESSAGE_NON_ENREGISTREE =
  "Impossible de joindre votre base : la fiche n'a pas été enregistrée. Réessayez.";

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
): Promise<FicheReception> {
  const remise: FicheReception = { ...fiche, statut: 'a_valider' };
  try {
    await reception.ecrire(remise, { depuisEnregistrement: true });
  } catch {
    // Le document garde « enregistrement » : la reprise au démarrage le remettra à valider.
  }
  return remise;
}

type JournalFiche = NonNullable<FicheReception['journal']>;

/** Le lot est cherché par le journal seul : numéro retenu, espèce écrite, date de réception écrite. */
function trouverLotDuJournal(base: BaseChargee, journal: JournalFiche) {
  return base.classeur.lots.find(
    (l) =>
      l.numeroLot === journal.numeroRetenu &&
      l.espece === journal.especeEcrite &&
      l.dateReception === journal.dateReceptionSerie,
  );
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
      await reception.rattacherPhoto(journal.numeroRetenu, fiche.photo.assetId, fiche.id);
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
  if (base.repli) return refus('base_en_repli', MESSAGE_BASE_EN_REPLI, fiche);

  // D-03 : une fiche à journal est cherchée dans la base avant toute écriture.
  if (fiche.journal !== null) {
    if (!base.confirmee) return refus('injoignable', MESSAGE_NON_ENREGISTREE, fiche);
    const dejaLa = trouverLotDuJournal(base, fiche.journal);
    if (dejaLa !== undefined) {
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
  }

  // 1. Contrôle sur la base à jour : le numéro proposé est recalculé ici, jamais à la lecture.
  const controle = controlerFiche(fiche.saisie, {
    listes: base.classeur.listes,
    numerosBase: base.classeur.lots.map((l) => l.numeroLot),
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

  const ligneLibre = base.classeur.premiereLigneLibre.stock;
  if (ligneLibre === null || ligneLibre > base.classeur.schemas.stock.derniereLigne) {
    return refus('lignes_epuisees', MESSAGE_LIGNES_EPUISEES, fiche);
  }

  // 2. Journal d'intention : ce qui va réellement être écrit, avant tout upload.
  const numeroRetenu = texteDe(controle.valeurs[ENTETES_STOCK.numeroLot]);
  const especeEcrite = texteDe(controle.valeurs[ENTETES_STOCK.espece]);
  const dateValeur = controle.valeurs[ENTETES_STOCK.dateReception];
  if (
    numeroRetenu === null ||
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
    },
  };
  try {
    await reception.ecrire(enCours);
  } catch {
    return refus(
      'injoignable',
      'Impossible de joindre votre base. Vérifiez la connexion puis réessayez.',
      fiche,
    );
  }

  // 3. Ligne de TabStock, colonnes de saisie seulement.
  let octets: Uint8Array;
  let ligne: number;
  try {
    const ajout = await ajouterLigne(base.octets, 'TabStock', controle.valeurs);
    octets = ajout.bytes;
    ligne = ajout.ligne;
  } catch (e) {
    const remise = await remettreAValider(enCours, reception);
    if (e instanceof ErreurEcriture) {
      if (e.code === 'lignes_epuisees') {
        return refus('lignes_epuisees', MESSAGE_LIGNES_EPUISEES, remise);
      }
      if (
        e.code === 'cellule_non_vide' ||
        e.code === 'colonne_formule' ||
        e.code === 'integrite' ||
        e.code === 'relecture'
      ) {
        return refus(e.code, e.message, remise);
      }
      return refus('controle', e.message, remise);
    }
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
      return refus(
        'base_modifiee',
        MESSAGES_DEPOT.base_modifiee,
        await remettreAValider(enCours, reception),
      );
    }
    if (code === 'verrou_occupe') {
      return refus('verrou_occupe', MESSAGE_VERROU, await remettreAValider(enCours, reception));
    }
    if (code === 'lecture_seule') {
      return refus(
        'lecture_seule',
        MESSAGES_DEPOT.lecture_seule,
        await remettreAValider(enCours, reception),
      );
    }
    if (code === 'capacite_absente') {
      return refus(
        'capacite_absente',
        MESSAGES_DEPOT.capacite_absente,
        await remettreAValider(enCours, reception),
      );
    }
    if (code === 'verification') {
      return refus(
        'integrite',
        MESSAGES_DEPOT.verification,
        await remettreAValider(enCours, reception),
      );
    }
    if (code === 'issue_inconnue') return refus('injoignable', MESSAGE_INTERROMPU, enCours);
    // Tout autre code est certain : rien n'a été écrit.
    return refus(
      'injoignable',
      MESSAGE_NON_ENREGISTREE,
      await remettreAValider(enCours, reception),
    );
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
      await reception.rattacherPhoto(numeroRetenu, fiche.photo.assetId, fiche.id);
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
 * Le lot est cherché par le journal seul (numéro retenu, espèce écrite, date de réception écrite).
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
    const lot = journal === null ? undefined : trouverLotDuJournal(base, journal);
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
        await reception.ecrire(remise, { depuisEnregistrement: true });
        resultat.push(remise);
      } catch {
        resultat.push(fiche);
      }
      continue;
    }
    resultat.push(await conclureEnregistree(fiche, journal, lot, base, reception));
  }
  return resultat;
}
