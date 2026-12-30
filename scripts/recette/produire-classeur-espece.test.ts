// Le classeur remis au contrôle dans Excel porte bien les valeurs annoncées, et ne diffère du témoin
// que par la feuille « Espèces » et la signature (D-27).
import { beforeAll, describe, expect, it } from 'vitest';
import { validerExportSiras } from '../../src/domaine/base/signature';
import { comparerParties } from '../../src/domaine/xlsx/integrite';
import { lireClasseurV2 } from '../../src/domaine/xlsx/lectureV2';
import { lireSchemasTables } from '../../src/domaine/xlsx/schema';
import { ouvrirClasseur } from '../../src/domaine/xlsx/zip';
import { fabriquerClasseurs } from './produire-classeur-espece';

let classeurs: Awaited<ReturnType<typeof fabriquerClasseurs>>;

beforeAll(async () => {
  classeurs = await fabriquerClasseurs();
}, 120_000);

describe('classeurs du contrôle dans Excel', () => {
  it('le classeur modifié porte les valeurs attendues, le témoin les anciennes', async () => {
    const avant = await lireClasseurV2(classeurs.temoin);
    const apres = await lireClasseurV2(classeurs.modifie);
    // Renseigné (texte et nombre), corrigé, illisible corrigée, vidée.
    expect(classeurs.attendus).toHaveLength(5);
    for (const a of classeurs.attendus) {
      const valeur = (c: typeof avant) => {
        const lu = c.attributsEspeces.find((e) => e.espece === a.espece)![a.cle];
        if (lu.etat === 'renseigne') return lu.valeur;
        return lu.etat === 'illisible' ? lu.texte : null;
      };
      expect(valeur(avant), a.cellule).toBe(a.ancienne);
      expect(valeur(apres), a.cellule).toBe(a.nouvelle);
    }
    expect(classeurs.attendus.filter((a) => a.ancienne === null)).toHaveLength(2);
    expect(classeurs.attendus.filter((a) => a.nouvelle === null)).toHaveLength(1);
  });

  it('les deux fichiers s’importent', async () => {
    expect((await validerExportSiras(classeurs.temoin)).ok).toBe(true);
    expect((await validerExportSiras(classeurs.modifie)).ok).toBe(true);
  });

  it('seules la feuille « Espèces » et la signature les distinguent', async () => {
    const temoin = await ouvrirClasseur(classeurs.temoin);
    const feuille = lireSchemasTables(temoin).find((s) => s.nom === 'TabEspeces')!.cheminFeuille;
    const diff = comparerParties(temoin, await ouvrirClasseur(classeurs.modifie));
    expect(diff.ajoutees).toEqual([]);
    expect(diff.manquantes).toEqual([]);
    expect(diff.modifiees.sort()).toEqual(['docProps/custom.xml', feuille].sort());
    expect(classeurs.parties).toEqual([feuille]);
  });
});
