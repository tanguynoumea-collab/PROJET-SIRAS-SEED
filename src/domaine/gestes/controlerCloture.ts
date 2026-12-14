// Contrôle de la clôture d'un lot (D-05, D-15, D-17) : éliminé, fusionné, introuvable.
// Le restant éventuel part dans la même écriture, sous forme de mouvement(s) : jamais arrondi
// au centième (le restant de la vue est déjà arrondi à 3 décimales).
import { ENTETES_V2 } from '../modele/colonnesV2';
import type { ValeurCellule } from '../modele/types';
import {
  CODES_DESTINATION,
  controlerDateGeste,
  date,
  fmtGrammes,
  nombre,
  probleme,
  resultat,
  texte,
  trouverLot,
} from './commun';
import {
  MESSAGES_GESTE,
  type AjoutGeste,
  type ClotureSaisie,
  type ContexteGeste,
  type ProblemeGeste,
  type ResultatGeste,
  type SaisieCloture,
  type ValeurAttendue,
} from './types';
import type { FamilleStatut, LotCalcule } from '../stock/vueLots';

/** « Épuisé (historique) » est réservé à la migration : l'app ne le propose pas. */
export const CLOTURES_SAISIES = ['Éliminé', 'Fusionné', 'Introuvable'] as const;

/** Seul un lot Disponible peut être fusionné (règle unique, ARCH-106). */
export function fusionPossible(famille: FamilleStatut | null): boolean {
  return famille === 'disponible';
}

/** Clôtures proposées à l'écran : celles des listes du classeur, sans la fusion si elle est impossible. */
export function cloturesPossibles(
  famille: FamilleStatut | null,
  clotures: readonly string[],
): ClotureSaisie[] {
  return CLOTURES_SAISIES.filter(
    (c) => clotures.includes(c) && (c !== 'Fusionné' || fusionPossible(famille)),
  );
}

function mouvement(
  identifiant: string,
  serie: number,
  type: string,
  masse: number,
  remarques: string,
): AjoutGeste {
  const valeurs: Record<string, ValeurCellule> = {
    [ENTETES_V2.TabMouvements.identifiant]: texte(identifiant),
    [ENTETES_V2.TabMouvements.date]: date(serie),
    [ENTETES_V2.TabMouvements.typeMouvement]: texte(type),
    [ENTETES_V2.TabMouvements.porteSur]: texte('trié'),
    [ENTETES_V2.TabMouvements.masse]: nombre(masse),
    [ENTETES_V2.TabMouvements.remarques]: texte(remarques),
  };
  return { table: 'TabMouvements', valeurs };
}

export function controlerCloture(saisie: SaisieCloture, ctx: ContexteGeste): ResultatGeste {
  const { vue, listes, aujourdhui } = ctx;
  const problemes: ProblemeGeste[] = [];

  // 1. Lot
  const { lot: lc, probleme: pLot } = trouverLot(vue, saisie.lot);
  if (pLot !== null) problemes.push(pLot);
  if (lc !== null && lc.lot.cloture !== null) {
    if (lc.lot.clotureAnnulee !== null) {
      problemes.push(probleme('cloture_annulee', 'lot', 'erreur', MESSAGES_GESTE.clotureAnnulee));
    } else {
      problemes.push(
        probleme('deja_cloture', 'lot', 'erreur', MESSAGES_GESTE.dejaCloture(lc.statut)),
      );
    }
  }

  // 2. Clôture
  const cloture: ClotureSaisie | null =
    CLOTURES_SAISIES.find((c) => c === saisie.cloture && listes.clotures.includes(c)) ?? null;
  if (cloture === null) {
    problemes.push(probleme('cloture_absente', 'cloture', 'erreur', MESSAGES_GESTE.clotureAbsente));
  }

  // 3. Motif (éliminé)
  const motif = saisie.motif.trim();
  if (cloture === 'Éliminé' && !listes.motifs.includes(motif)) {
    problemes.push(probleme('motif_absent', 'motif', 'erreur', MESSAGES_GESTE.motifElimination));
  }

  // 4. Destination (fusionné)
  let destination: LotCalcule | null = null;
  if (cloture === 'Fusionné') {
    if (saisie.destination.trim() === '') {
      problemes.push(
        probleme('destination_vide', 'destination', 'erreur', MESSAGES_GESTE.destinationVide),
      );
    } else {
      const { lot: dest, probleme: pDest } = trouverLot(vue, saisie.destination, CODES_DESTINATION);
      if (pDest !== null) problemes.push(pDest);
      destination = dest;
      if (dest !== null) {
        if (lc !== null && dest.ligne === lc.ligne) {
          problemes.push(
            probleme(
              'destination_identique',
              'destination',
              'erreur',
              MESSAGES_GESTE.destinationIdentique,
            ),
          );
        } else if (dest.famille === 'cloture') {
          problemes.push(
            probleme(
              'destination_cloturee',
              'destination',
              'erreur',
              MESSAGES_GESTE.destinationCloturee(dest.lot.identifiant, dest.statut),
            ),
          );
        } else if (dest.restantG === null) {
          problemes.push(
            probleme(
              'destination_sans_stock',
              'destination',
              'erreur',
              MESSAGES_GESTE.destinationSansStock(dest.lot.identifiant),
            ),
          );
        }
      }
    }
    if (lc !== null && lc.lot.cloture === null && !fusionPossible(lc.famille)) {
      problemes.push(
        probleme('fusion_sans_stock', 'lot', 'erreur', MESSAGES_GESTE.fusionSansStock),
      );
    }
  }

  // 5. Date de clôture
  problemes.push(
    ...controlerDateGeste(saisie.dateSerie, {
      aujourdhui,
      reception: lc?.lot.dateReception ?? null,
      champ: 'date',
    }),
  );

  if (lc === null || cloture === null || saisie.dateSerie === null) {
    return resultat(problemes, lc, null, null, null);
  }

  const serie = saisie.dateSerie;
  const identifiant = lc.lot.identifiant;
  const restant = lc.restantG !== null && lc.restantG > 0 ? lc.restantG : null;

  // Cellules de la ligne de TabStock
  const valeurs: Record<string, ValeurCellule> = { [ENTETES_V2.TabStock.cloture]: texte(cloture) };
  const attendu: Record<string, ValeurAttendue> = {
    [ENTETES_V2.TabStock.cloture]: null,
    [ENTETES_V2.TabStock.clotureAnnulee]: null,
  };
  if (cloture === 'Éliminé') valeurs[ENTETES_V2.TabStock.motifCloture] = texte(motif);
  if (cloture === 'Fusionné' && destination !== null) {
    valeurs[ENTETES_V2.TabStock.fusionneDans] = texte(destination.lot.identifiant);
  }
  valeurs[ENTETES_V2.TabStock.dateCloture] = date(serie);
  for (const nom of Object.keys(valeurs)) attendu[nom] = null;
  attendu[ENTETES_V2.TabStock.masseTriee] = lc.lot.masseTrieeG === null ? null : 'rempli';

  // Mouvement(s) du restant, dans la même écriture
  const ajouts: AjoutGeste[] = [];
  let recapitulatif: string | null = null;
  if (restant !== null) {
    if (cloture === 'Éliminé') {
      ajouts.push(mouvement(identifiant, serie, 'élimination', restant, motif));
      recapitulatif = MESSAGES_GESTE.recapElimination(fmtGrammes(restant));
    } else if (cloture === 'Introuvable') {
      ajouts.push(mouvement(identifiant, serie, "ajustement d'inventaire", restant, 'introuvable'));
      recapitulatif = MESSAGES_GESTE.recapElimination(fmtGrammes(restant));
    } else if (destination !== null) {
      const idDest = destination.lot.identifiant;
      ajouts.push(
        mouvement(identifiant, serie, 'fusion sortie', restant, `Fusion dans ${idDest}`),
        mouvement(idDest, serie, 'fusion entrée', -restant, `Fusion depuis ${identifiant}`),
      );
      recapitulatif = MESSAGES_GESTE.recapFusion(fmtGrammes(restant), idDest);
    }
  }

  return resultat(
    problemes,
    lc,
    {
      completion: { identifiant, ligneAttendue: lc.ligne, attendu, valeurs },
      ajouts,
    },
    recapitulatif,
    cloture,
  );
}
