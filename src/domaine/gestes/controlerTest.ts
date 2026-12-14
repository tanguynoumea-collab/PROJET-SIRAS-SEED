// Contrôle de la saisie d'un test (D-07) : un comptage écrit les graines par gramme, une
// germination écrit le taux en fraction (÷ 100, 4 décimales au plus) dans une ligne de TabTests.
import { ENTETES_V2 } from '../modele/colonnesV2';
import { analyserPoids } from '../mouvements/masse';
import type { ValeurCellule } from '../modele/types';
import { controlerDateGeste, date, nombre, probleme, resultat, texte, trouverLot } from './commun';
import {
  MESSAGES_GESTE,
  type ContexteGeste,
  type ProblemeGeste,
  type ResultatGeste,
  type SaisieTest,
} from './types';

const EPSILON = 1e-9;

export function controlerTest(saisie: SaisieTest, ctx: ContexteGeste): ResultatGeste {
  const { vue, listes, aujourdhui } = ctx;
  const problemes: ProblemeGeste[] = [];

  const { lot: lc, probleme: pLot } = trouverLot(vue, saisie.lot);
  if (pLot !== null) problemes.push(pLot);
  if (lc !== null && lc.famille === 'cloture') {
    problemes.push(
      probleme('statut_refuse', 'lot', 'erreur', MESSAGES_GESTE.statutTest(lc.statut)),
    );
  }

  // Type : comparé et écrit en minuscules
  const type = saisie.type.trim().toLowerCase();
  const typeValide = type !== '' && listes.typesTest.some((t) => t.toLowerCase() === type);
  if (!typeValide) {
    problemes.push(probleme('type_test_absent', 'type', 'erreur', MESSAGES_GESTE.typeTest));
  }

  // Valeur
  const poids = analyserPoids(saisie.valeurTexte);
  let valeurEcrite: number | null = null;
  let nomColonne: string | null = null;
  if (typeValide && type === 'comptage') {
    if (poids !== null && poids > 0) {
      valeurEcrite = poids;
      nomColonne = ENTETES_V2.TabTests.grainesParGramme;
    } else {
      problemes.push(
        probleme('valeur_invalide', 'valeur', 'erreur', MESSAGES_GESTE.grainesParGramme),
      );
    }
  } else if (typeValide && type === 'germination') {
    if (poids !== null && poids <= 100) {
      valeurEcrite = Math.round(poids * 100) / 10000;
      nomColonne = ENTETES_V2.TabTests.tauxGermination;
    } else {
      problemes.push(probleme('taux_hors_bornes', 'valeur', 'erreur', MESSAGES_GESTE.taux));
    }
  }

  problemes.push(
    ...controlerDateGeste(saisie.dateSerie, {
      aujourdhui,
      reception: lc?.lot.dateReception ?? null,
      champ: 'date',
    }),
  );

  // Doublon : même type, même date, même valeur
  if (lc !== null && valeurEcrite !== null && saisie.dateSerie !== null) {
    const doublon = lc.tests.some((t) => {
      if (t.type?.toLowerCase() !== type || t.date !== saisie.dateSerie) return false;
      const existante = type === 'comptage' ? t.grainesParGramme : t.tauxGermination;
      return existante !== null && Math.abs(existante - valeurEcrite) < EPSILON;
    });
    if (doublon) {
      problemes.push(
        probleme('test_en_double', 'valeur', 'avertissement', MESSAGES_GESTE.testEnDouble),
      );
    }
  }

  if (lc === null || valeurEcrite === null || nomColonne === null || saisie.dateSerie === null) {
    return resultat(problemes, lc, null, null, null);
  }

  const valeurs: Record<string, ValeurCellule> = {
    [ENTETES_V2.TabTests.identifiant]: texte(lc.lot.identifiant),
    [ENTETES_V2.TabTests.date]: date(saisie.dateSerie),
    [ENTETES_V2.TabTests.type]: texte(type),
    [nomColonne]: nombre(valeurEcrite),
  };
  return resultat(
    problemes,
    lc,
    { completion: null, ajouts: [{ table: 'TabTests', valeurs }] },
    null,
    lc.statut,
  );
}
