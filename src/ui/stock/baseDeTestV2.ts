// Fabrique d'état de base v2 pour les tests d'écran (jamais importé par le code de l'app).
import { classeurV1Vide } from '../../domaine/modele/classeurV1Vide';
import type { ClasseurV2 } from '../../domaine/modele/typesV2';
import { indexerLots } from '../../domaine/recherche/indexer';
import { calculerVue } from '../../domaine/stock/vueLots';
import type { BaseChargee } from '../../base/types';
import type { EtatBase } from '../../store/baseStore';

export {
  classeurV2,
  listesV2,
  lotV2,
  mouvementV2,
  testV2,
} from '../../../tests/fabriques/classeurV2';

export function etatPretV2(
  c: ClasseurV2,
  options: { repli?: boolean; bandeauFormat2?: boolean } = {},
): EtatBase {
  return {
    statut: 'pret',
    base: {
      repli: options.repli ?? false,
      classeur: classeurV1Vide(),
      classeurV2: c,
      seq: 1,
      seqPointeur: 1,
      confirmee: true,
    } as unknown as BaseChargee,
    index: indexerLots(classeurV1Vide()),
    anomalies: new Map(),
    bienvenue: false,
    vue: calculerVue(c),
    bandeauFormat2: options.bandeauFormat2 ?? false,
  };
}
