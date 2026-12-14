// Fabrique d'état de base v2 pour les tests d'écran (jamais importé par le code de l'app).
import type { ClasseurV2 } from '../../src/domaine/modele/typesV2';
import { calculerVue } from '../../src/domaine/stock/vueLots';
import type { BaseChargee } from '../../src/base/types';
import type { EtatBase } from '../../src/store/baseStore';

export { classeurV2, listesV2, lotV2, mouvementV2, testV2 } from './classeurV2';

export function etatPretV2(
  c: ClasseurV2,
  options: { repli?: boolean; bandeauFormat2?: boolean } = {},
): EtatBase {
  return {
    statut: 'pret',
    base: {
      repli: options.repli ?? false,
      classeurV2: c,
      seq: 1,
      seqPointeur: 1,
      confirmee: true,
    } as unknown as BaseChargee,
    vue: calculerVue(c),
    bandeauFormat2: options.bandeauFormat2 ?? false,
  };
}
