// Contrôle de l'annulation d'une clôture (D-06, D-16) : seule la date de « Clôture annulée » est
// écrite. Les mouvements écrits à la clôture restent.
import { ENTETES_V2 } from '../modele/colonnesV2';
import { calculerStatutV2 } from '../stock/statut';
import { controlerDateGeste, date, probleme, resultat, trouverLot } from './commun';
import {
  MESSAGES_GESTE,
  type ContexteGeste,
  type ProblemeGeste,
  type ResultatGeste,
  type SaisieAnnulationCloture,
} from './types';

const CLOTURES_AVEC_MOUVEMENTS = ['Éliminé', 'Fusionné', 'Introuvable'];

export function controlerAnnulationCloture(
  saisie: SaisieAnnulationCloture,
  ctx: ContexteGeste,
): ResultatGeste {
  const problemes: ProblemeGeste[] = [];

  const { lot: lc, probleme: pLot } = trouverLot(ctx.vue, saisie.lot);
  if (pLot !== null) problemes.push(pLot);

  if (lc !== null) {
    if (lc.lot.cloture === null) {
      problemes.push(probleme('non_cloture', 'lot', 'erreur', MESSAGES_GESTE.nonCloture));
    } else if (lc.lot.clotureAnnulee !== null) {
      problemes.push(probleme('deja_annulee', 'lot', 'erreur', MESSAGES_GESTE.dejaAnnulee));
    } else if (CLOTURES_AVEC_MOUVEMENTS.includes(lc.lot.cloture)) {
      problemes.push(
        probleme(
          'mouvements_conserves',
          'lot',
          'avertissement',
          MESSAGES_GESTE.mouvementsConserves,
        ),
      );
    }
  }

  problemes.push(
    ...controlerDateGeste(saisie.dateSerie, {
      aujourdhui: ctx.aujourdhui,
      reception: lc?.lot.dateReception ?? null,
      champ: 'date',
    }),
  );
  const dateCloture = lc?.lot.dateCloture ?? null;
  if (saisie.dateSerie !== null && dateCloture !== null && saisie.dateSerie < dateCloture) {
    problemes.push(
      probleme('date_avant_cloture', 'date', 'avertissement', MESSAGES_GESTE.avantCloture),
    );
  }

  if (lc === null || saisie.dateSerie === null) {
    return resultat(problemes, lc, null, null, null);
  }

  const statutApres = calculerStatutV2({
    masseBruteG: lc.lot.masseBruteG,
    masseTrieeG: lc.lot.masseTrieeG,
    cloture: lc.lot.cloture,
    clotureAnnulee: saisie.dateSerie,
    restantG: lc.restantG,
  });

  return resultat(
    problemes,
    lc,
    {
      completion: {
        identifiant: lc.lot.identifiant,
        ligneAttendue: lc.ligne,
        attendu: {
          [ENTETES_V2.TabStock.cloture]: 'rempli',
          [ENTETES_V2.TabStock.clotureAnnulee]: null,
        },
        valeurs: { [ENTETES_V2.TabStock.clotureAnnulee]: date(saisie.dateSerie) },
      },
      ajouts: [],
    },
    null,
    statutApres,
  );
}
