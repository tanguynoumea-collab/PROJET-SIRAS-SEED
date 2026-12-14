// Contrôle du tri d'un lot (D-04) : la masse triée et la date de tri complètent la ligne de TabStock.
import { formaterDate } from '../dates/formater';
import { analyserPoids } from '../mouvements/masse';
import { calculerRestantV2, calculerStatutV2 } from '../stock/statut';
import {
  controlerDateGeste,
  date,
  fmtGrammes,
  nombre,
  probleme,
  resultat,
  trouverLot,
} from './commun';
import {
  MESSAGES_GESTE,
  type ContexteGeste,
  type ProblemeGeste,
  type ResultatGeste,
  type SaisieTri,
  type ValeurAttendue,
} from './types';
import type { ValeurCellule } from '../modele/types';

const STATUTS_TRIABLES = ['À trier', 'Masse inconnue'];

export function controlerTri(saisie: SaisieTri, ctx: ContexteGeste): ResultatGeste {
  const problemes: ProblemeGeste[] = [];

  const { lot: lc, probleme: pLot } = trouverLot(ctx.vue, saisie.lot);
  if (pLot !== null) problemes.push(pLot);

  if (lc !== null) {
    if (lc.lot.masseTrieeG !== null) {
      problemes.push(probleme('deja_trie', 'lot', 'erreur', MESSAGES_GESTE.dejaTrie));
    } else if (!STATUTS_TRIABLES.includes(lc.statut)) {
      problemes.push(
        probleme('statut_refuse', 'lot', 'erreur', MESSAGES_GESTE.statutTri(lc.statut)),
      );
    }
  }

  const poids = analyserPoids(saisie.masseTexte);
  const masse = poids !== null && poids > 0 ? poids : null;
  if (masse === null) {
    problemes.push(probleme('masse_invalide', 'masse', 'erreur', MESSAGES_GESTE.masse));
  } else if (lc?.lot.masseBruteG != null && masse > lc.lot.masseBruteG) {
    problemes.push(
      probleme(
        'masse_superieure_brute',
        'masse',
        'avertissement',
        MESSAGES_GESTE.masseSuperieureBrute(fmtGrammes(lc.lot.masseBruteG)),
      ),
    );
  }

  problemes.push(
    ...controlerDateGeste(saisie.dateSerie, {
      aujourdhui: ctx.aujourdhui,
      reception: lc?.lot.dateReception ?? null,
      champ: 'date',
    }),
  );

  const dateTriExistante = lc?.lot.dateTri ?? null;
  const ecrireDate = dateTriExistante === null;
  if (!ecrireDate) {
    problemes.push(
      probleme(
        'date_tri_conservee',
        'date',
        'avertissement',
        MESSAGES_GESTE.dateTriConservee(formaterDate(dateTriExistante) ?? ''),
      ),
    );
  }

  if (lc === null || masse === null || saisie.dateSerie === null) {
    return resultat(problemes, lc, null, null, null);
  }

  const valeurs: Record<string, ValeurCellule> = { 'Masse triée (g)': nombre(masse) };
  const attendu: Record<string, ValeurAttendue> = { 'Masse triée (g)': null };
  if (ecrireDate) {
    valeurs['Date de tri'] = date(saisie.dateSerie);
    attendu['Date de tri'] = null;
  }
  attendu['Clôture'] = lc.lot.cloture === null ? null : 'rempli';

  const statutApres = calculerStatutV2({
    masseBruteG: lc.lot.masseBruteG,
    masseTrieeG: masse,
    cloture: lc.lot.cloture,
    clotureAnnulee: lc.lot.clotureAnnulee,
    restantG: calculerRestantV2(masse, lc.mouvements),
  });

  return resultat(
    problemes,
    lc,
    {
      completion: {
        identifiant: lc.lot.identifiant,
        ligneAttendue: lc.ligne,
        attendu,
        valeurs,
      },
      ajouts: [],
    },
    null,
    statutApres,
  );
}
