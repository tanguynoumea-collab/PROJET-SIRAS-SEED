// Enregistrement d'un geste de vie du lot (tri, masse triée, clôture, annulation de clôture, test).
// Ordre : contrôle sur la base à jour -> appliquerOperation (complétion et ajouts en un seul zip)
// -> confirmerEcriture (depot.enregistrer, accusé perdu, relecture), la queue partagée avec
// enregistrerMouvement. Jamais d'écriture depuis une base en repli.
// Pas de journal : après un accusé perdu, la base relue dit si le geste a été écrit (cellules
// complétées et lignes ajoutées conformes) : jamais de doublon de mouvements de fusion.
import { serieDuJourLocal } from '../domaine/dates/serie';
import { controlerAnnulationCloture } from '../domaine/gestes/controlerAnnulationCloture';
import { controlerCloture } from '../domaine/gestes/controlerCloture';
import { controlerTest } from '../domaine/gestes/controlerTest';
import { controlerTri } from '../domaine/gestes/controlerTri';
import {
  MESSAGES_GESTE,
  type ProblemeGeste,
  type ResultatGeste,
  type SaisieAnnulationCloture,
  type SaisieCloture,
  type SaisieTest,
  type SaisieTri,
} from '../domaine/gestes/types';
import type { ValeurCellule } from '../domaine/modele/types';
import type { LotV2 } from '../domaine/modele/typesV2';
import { calculerVue } from '../domaine/stock/vueLots';
import { ErreurEcriture } from '../domaine/xlsx/cellules';
import { appliquerOperation } from '../domaine/xlsx/operation';
import { confirmerEcriture, mouvementConforme } from './confirmerEcriture';
import { MESSAGE_MOUVEMENTS_EPUISES } from './enregistrerMouvement';
import { MESSAGE_BASE_EN_REPLI } from './erreurs';
import type { BaseChargee, Depot } from './types';

export type DemandeGeste =
  | { type: 'tri' | 'masse_triee'; saisie: SaisieTri }
  | { type: 'cloture'; saisie: SaisieCloture }
  | { type: 'annulation_cloture'; saisie: SaisieAnnulationCloture }
  | { type: 'test'; saisie: SaisieTest };

export type CodeRefusGeste =
  | 'controle'
  | 'lignes_epuisees'
  | 'cellule_non_vide'
  | 'cellule_introuvable'
  | 'precondition_echouee'
  | 'ligne_introuvable'
  | 'identifiant_ambigu'
  | 'colonne_formule'
  | 'integrite'
  | 'relecture'
  | 'base_modifiee'
  | 'verrou_occupe'
  | 'lecture_seule'
  | 'capacite_absente'
  | 'injoignable'
  | 'base_en_repli';

export type IssueGeste =
  | {
      type: 'enregistree';
      // null : le geste est écrit mais la relecture a échoué, la base est à relire (D-03).
      base: BaseChargee | null;
      geste: DemandeGeste['type'];
      identifiant: string;
      ligneLot: number;
      lignesMouvements: number[];
      ligneTest: number | null;
      retrouveeApresCoupure: boolean;
      message: string;
    }
  | {
      type: 'refusee';
      code: CodeRefusGeste;
      message: string;
      problemes?: readonly ProblemeGeste[];
      baseRelue?: BaseChargee;
    }
  | { type: 'incertaine'; message: string };

export interface DependancesGeste {
  depot: Depot;
  base: BaseChargee;
  horloge: () => Date;
}

export const MESSAGE_TESTS_EPUISES =
  "Toutes les lignes préparées des Tests sont remplies : demandez à Tanguy d'en ajouter.";
export const MESSAGE_INTERROMPU_GESTE =
  "La connexion a été interrompue pendant l'enregistrement. Relisez la base avant un nouveau geste : il sera retrouvé s'il a été écrit.";
export const MESSAGE_BASE_CHANGEE_GESTE =
  'Votre base a changé entre-temps : vérifiez la fiche du lot puis réessayez.';
export const MESSAGE_NON_ENREGISTRE_GESTE =
  "La connexion a été interrompue : le geste n'a pas été enregistré. Réessayez.";
export const MESSAGE_CELLULE_INTROUVABLE =
  'Une cellule attendue manque sur la ligne de ce lot : le classeur a été modifié dans Excel, demandez à Tanguy.';

const MESSAGES_DEJA_FAIT: Record<DemandeGeste['type'], string> = {
  tri: MESSAGES_GESTE.dejaTrie,
  masse_triee: MESSAGES_GESTE.dejaTrie,
  cloture: 'Ce lot est déjà clôturé.',
  annulation_cloture: MESSAGES_GESTE.dejaAnnulee,
  test: 'Le geste a déjà été enregistré.',
};

type Refus = Extract<IssueGeste, { type: 'refusee' }>;
const refus = (code: CodeRefusGeste, message: string, extra: Partial<Refus> = {}): Refus => ({
  type: 'refusee',
  code,
  message,
  ...extra,
});

/** Entête de TabStock -> champ de LotV2 (colonnes complétables des gestes). */
const CHAMP_LOT: Readonly<Record<string, keyof LotV2>> = {
  'Masse triée (g)': 'masseTrieeG',
  'Date de tri': 'dateTri',
  Clôture: 'cloture',
  'Motif de clôture': 'motifCloture',
  'Fusionné dans': 'fusionneDans',
  'Date de clôture': 'dateCloture',
  'Clôture annulée': 'clotureAnnulee',
};

function valeurEgale(lue: unknown, v: ValeurCellule): boolean {
  switch (v.type) {
    case 'nombre':
      return typeof lue === 'number' && Math.abs(lue - v.valeur) < 1e-9;
    case 'date':
      return typeof lue === 'number' && lue === v.serie;
    case 'texte':
      return typeof lue === 'string' && lue === v.valeur;
  }
}

const FORMAT_GRAMMES = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });
const grammes = (x: number): string => FORMAT_GRAMMES.format(x);

function controler(demande: DemandeGeste, ctx: Parameters<typeof controlerTri>[1]): ResultatGeste {
  switch (demande.type) {
    case 'tri':
    case 'masse_triee':
      return controlerTri(demande.saisie, ctx);
    case 'cloture':
      return controlerCloture(demande.saisie, ctx);
    case 'annulation_cloture':
      return controlerAnnulationCloture(demande.saisie, ctx);
    case 'test':
      return controlerTest(demande.saisie, ctx);
  }
}

function messageSucces(
  demande: DemandeGeste,
  identifiant: string,
  controle: ResultatGeste,
  completion: Readonly<Record<string, ValeurCellule>>,
): string {
  const masseTriee = completion['Masse triée (g)'];
  switch (demande.type) {
    case 'tri':
      return `Tri enregistré pour le lot ${identifiant} : ${grammes(masseTriee?.type === 'nombre' ? masseTriee.valeur : 0)} g triés.`;
    case 'masse_triee':
      return `Masse triée enregistrée pour le lot ${identifiant} : ${grammes(masseTriee?.type === 'nombre' ? masseTriee.valeur : 0)} g.`;
    case 'cloture': {
      const debut = `Lot ${identifiant} clôturé (${demande.saisie.cloture})`;
      const mouvements = controle.ecritures?.ajouts ?? [];
      const premiere = mouvements[0]?.valeurs['Masse (g)'];
      if (premiere?.type !== 'nombre') return `${debut}.`;
      const g = grammes(premiere.valeur);
      if (demande.saisie.cloture === 'Fusionné') {
        const dest = mouvements[1]?.valeurs['Identifiant'];
        return `${debut} : ${g} g ajoutés au lot ${dest?.type === 'texte' ? dest.valeur : demande.saisie.destination}.`;
      }
      return `${debut} : ${g} g retirés du stock.`;
    }
    case 'annulation_cloture':
      return `Clôture annulée pour le lot ${identifiant}.`;
    case 'test': {
      const type = demande.saisie.type === 'comptage' ? 'Comptage' : 'Germination';
      return `Test enregistré pour le lot ${identifiant} (${type}).`;
    }
  }
}

export async function enregistrerGeste(
  demande: DemandeGeste,
  deps: DependancesGeste,
): Promise<IssueGeste> {
  const { depot, base, horloge } = deps;
  if (base.repli) return refus('base_en_repli', MESSAGE_BASE_EN_REPLI);
  const v2 = base.classeurV2;
  // Heure locale : le fuseau de la Nouvelle-Calédonie (UTC+11) décalerait la date en UTC.
  const aujourdhui = serieDuJourLocal(horloge());

  const controle = controler(demande, { vue: calculerVue(v2), listes: v2.listes, aujourdhui });
  if (!controle.pret || controle.ecritures === null || controle.lot === null) {
    const premiere = controle.problemes.find((p) => p.gravite === 'erreur');
    return refus('controle', premiere?.message ?? 'Le geste contient des erreurs.', {
      problemes: controle.problemes,
    });
  }
  const e = controle.ecritures;
  const identifiant = controle.lot.lot.identifiant;
  const ligneLot = controle.lot.ligne;

  if (
    e.ajouts.some((a) => a.table === 'TabMouvements') &&
    v2.premiereLigneLibre.TabMouvements === null
  ) {
    return refus('lignes_epuisees', MESSAGE_MOUVEMENTS_EPUISES);
  }
  if (e.ajouts.some((a) => a.table === 'TabTests') && v2.premiereLigneLibre.TabTests === null) {
    return refus('lignes_epuisees', MESSAGE_TESTS_EPUISES);
  }

  let octets: Uint8Array;
  let lignesMouvements: number[];
  let ligneTest: number | null;
  try {
    const op = await appliquerOperation(base.octets, {
      completions: e.completion === null ? [] : [{ table: 'TabStock', ...e.completion }],
      ajouts: e.ajouts,
    });
    octets = op.bytes;
    lignesMouvements = op.lignes.TabMouvements;
    ligneTest = op.lignes.TabTests[0] ?? null;
  } catch (err) {
    if (err instanceof ErreurEcriture) {
      switch (err.code) {
        case 'lignes_epuisees':
          return refus(
            'lignes_epuisees',
            e.ajouts.some((a) => a.table === 'TabTests')
              ? MESSAGE_TESTS_EPUISES
              : MESSAGE_MOUVEMENTS_EPUISES,
          );
        case 'cellule_non_vide':
        case 'precondition_echouee':
          return refus(err.code, MESSAGES_DEJA_FAIT[demande.type]);
        case 'cellule_introuvable':
          return refus('cellule_introuvable', MESSAGE_CELLULE_INTROUVABLE);
        case 'ligne_introuvable':
        case 'identifiant_ambigu':
        case 'colonne_formule':
        case 'integrite':
        case 'relecture':
          return refus(err.code, err.message);
        default:
          return refus('controle', err.message);
      }
    }
    throw err;
  }
  if (e.ajouts.some((a) => a.table === 'TabTests') && ligneTest === null) {
    return refus('integrite', 'La ligne écrite est introuvable.');
  }

  const ajoutsMouvements = e.ajouts.filter((a) => a.table === 'TabMouvements');
  const ajoutTest = e.ajouts.find((a) => a.table === 'TabTests');
  const completion = e.completion?.valeurs ?? {};

  const issue = await confirmerEcriture(octets, {
    depot,
    base,
    messages: {
      baseChangee: MESSAGE_BASE_CHANGEE_GESTE,
      nonEnregistre: MESSAGE_NON_ENREGISTRE_GESTE,
    },
    ecritureRetrouvee: (relu) => {
      const c = relu.classeurV2;
      if (e.completion !== null) {
        const lot = c.lots.find((l) => l.ligne === ligneLot);
        if (lot === undefined) return false;
        for (const [entete, v] of Object.entries(completion)) {
          const champ = CHAMP_LOT[entete];
          if (champ === undefined || !valeurEgale(lot[champ], v)) return false;
        }
      }
      for (const [i, a] of ajoutsMouvements.entries()) {
        const ligne = lignesMouvements[i];
        if (ligne === undefined) return false;
        if (
          !mouvementConforme(
            c.mouvements.find((m) => m.ligne === ligne),
            a.valeurs,
          )
        ) {
          return false;
        }
      }
      if (ajoutTest !== undefined) {
        const t = c.tests.find((x) => x.ligne === ligneTest);
        if (t === undefined) return false;
        const v = ajoutTest.valeurs;
        const graines = v['Graines par gramme'];
        const taux = v['Taux de germination'];
        return (
          valeurEgale(t.identifiant, v['Identifiant'] as ValeurCellule) &&
          valeurEgale(t.date, v['Date'] as ValeurCellule) &&
          valeurEgale(t.type, v['Type'] as ValeurCellule) &&
          (graines === undefined || valeurEgale(t.grainesParGramme, graines)) &&
          (taux === undefined || valeurEgale(t.tauxGermination, taux))
        );
      }
      return true;
    },
  });

  if (issue.type === 'incertaine') return { type: 'incertaine', message: MESSAGE_INTERROMPU_GESTE };
  if (issue.type === 'refusee') {
    return refus(issue.code, issue.message, issue.baseRelue ? { baseRelue: issue.baseRelue } : {});
  }
  return {
    type: 'enregistree',
    base: issue.base,
    geste: demande.type,
    identifiant,
    ligneLot,
    lignesMouvements,
    ligneTest,
    retrouveeApresCoupure: issue.retrouveeApresCoupure,
    message: messageSucces(demande, identifiant, controle, completion),
  };
}
