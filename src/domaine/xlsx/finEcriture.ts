// Fin commune des écritures chirurgicales : un échec n'écrit rien.
import { ErreurEcriture, annulerPatchs, type Patch } from './cellules';
import { comparerParties } from './integrite';
import { ouvrirClasseur, regenererClasseur, type ZipClasseur } from './zip';

export interface FeuilleEcrite {
  origine: string;
  xml: string;
  patchs: readonly Patch[];
}

/** Réversibilité des patchs, régénération du zip, contrôle des parties : rend les octets, ou lève. */
export async function finaliserEcriture(
  zip: ZipClasseur,
  feuilles: ReadonlyMap<string, FeuilleEcrite>,
  apresEcriture?: (chemin: string, xml: string) => string,
): Promise<Uint8Array> {
  // Les patchs doivent redonner chaque feuille d'origine, avant tout crochet de test.
  for (const [chemin, { origine, xml, patchs }] of feuilles) {
    if (annulerPatchs(xml, patchs) !== origine) {
      throw new ErreurEcriture('integrite', `Les patchs de ${chemin} ne sont pas réversibles.`);
    }
  }
  const remplacements = new Map<string, string>();
  for (const [chemin, { xml }] of feuilles) {
    remplacements.set(chemin, xml);
  }
  if (apresEcriture !== undefined) {
    for (const [chemin, xml] of [...remplacements]) {
      remplacements.set(chemin, apresEcriture(chemin, xml));
    }
  }

  const nouveau = await regenererClasseur(zip, remplacements);
  const zipNouveau = await ouvrirClasseur(nouveau);

  // Seules les feuilles touchées peuvent différer.
  const diff = comparerParties(zip, zipNouveau);
  const autres = diff.modifiees.filter((c) => !remplacements.has(c));
  if (autres.length > 0 || diff.ajoutees.length > 0 || diff.manquantes.length > 0) {
    throw new ErreurEcriture(
      'integrite',
      `Contrôle d'intégrité échoué : parties modifiées ${autres.join(', ') || 'aucune'}, ajoutées ${diff.ajoutees.join(', ') || 'aucune'}, manquantes ${diff.manquantes.join(', ') || 'aucune'}.`,
    );
  }
  return nouveau;
}
