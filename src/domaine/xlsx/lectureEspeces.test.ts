// D-08 sur un classeur entier : une formule ne cache que sa propre cellule de TabEspeces.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { avecEspeces, type EspeceFictive } from '../../../tests/fixtures/attributsV2';
import { CHEMIN_MINI_V2 } from '../../../tests/fixtures/chemins';
import { empreinteContenuV2 } from '../base/signature';
import type { ClasseurV2 } from '../modele/typesV2';
import { lireClasseurV2 } from './lectureV2';
import { lireTables } from './tables';

const especes = (formules: boolean): EspeceFictive[] => {
  const f = (valeur: string | number) => (formules ? { formule: '1+1', valeur } : valeur);
  return [
    {
      code: 'EXM',
      espece: 'Exemplum montanum',
      attributs: { famille: 'Exemplaceae', seuilMinimal: f(10) },
    },
    {
      code: 'SIL',
      espece: 'Silva specimen',
      attributs: { famille: f('Specimenaceae'), seuilMinimal: 20 },
    },
    {
      code: 'FIC',
      espece: 'Ficta ripicola',
      attributs: {
        famille: 'Fictaceae',
        seuilMinimal: 30,
        dureeConservation: formules ? { formule: 'A0', erreur: '#REF!' } : 24,
      },
    },
  ];
};

describe('lireClasseurV2, formules dans TabEspeces (D-08)', () => {
  let octets: Uint8Array;
  let avec: ClasseurV2;
  let sans: ClasseurV2;

  beforeAll(async () => {
    const base = new Uint8Array(readFileSync(CHEMIN_MINI_V2));
    octets = await avecEspeces(base, especes(true));
    avec = await lireClasseurV2(octets);
    sans = await lireClasseurV2(await avecEspeces(base, especes(false)));
  }, 120_000);

  it('formule en première ligne : seule sa cellule est illisible', () => {
    expect(avec.attributsEspeces.map((a) => a.seuilMinimal)).toEqual([
      { etat: 'illisible', texte: '10', formule: true },
      { etat: 'renseigne', valeur: 20 },
      { etat: 'renseigne', valeur: 30 },
    ]);
  });

  it('formule sur une autre ligne : sa valeur en cache n’est pas lue comme une saisie', () => {
    expect(avec.attributsEspeces.map((a) => a.famille)).toEqual([
      { etat: 'renseigne', valeur: 'Exemplaceae' },
      { etat: 'illisible', texte: 'Specimenaceae', formule: true },
      { etat: 'renseigne', valeur: 'Fictaceae' },
    ]);
  });

  it('formule en erreur : illisible, marquée formule, code d’erreur gardé', () => {
    expect(avec.attributsEspeces[2]!.dureeConservation).toEqual({
      etat: 'illisible',
      texte: '#REF!',
      formule: true,
    });
  });

  it('ne change ni les listes ni l’empreinte principale', async () => {
    expect(avec.listes).toEqual(sans.listes);
    expect(await empreinteContenuV2(avec)).toBe(await empreinteContenuV2(sans));
  });

  it('sans l’option, lireTables laisse les colonnes calculées de côté', async () => {
    const lu = await lireTables(octets, { tables: ['TabEspeces'], saisieSeulement: true });
    const lignes = lu.tables.get('TabEspeces')!.lignes;
    expect(lignes).toHaveLength(3);
    expect(lignes[0]!.valeurs).not.toHaveProperty(['Seuil minimal (g)']);
    expect(lignes[1]!.valeurs['Famille']).toBe('Specimenaceae');
    // Ligne 4 : colonne restée « saisie », son erreur en cache est signalée comme avant.
    expect(lu.erreurs.map((e) => [e.ligne, e.code])).toEqual([[4, '#REF!']]);
    expect(lu.formules).toEqual([]);
  }, 60_000);
});
