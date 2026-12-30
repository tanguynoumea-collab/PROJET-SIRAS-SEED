// La relecture arrête une valeur fausse que l'annulation du patch ne peut pas voir : le patch est bien
// celui qui a été écrit, donc réversible, mais il ne porte pas la valeur demandée.
// Fichier à part : il remplace la construction des cellules pour un seul appel.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { avecEspeces } from '../../../tests/fixtures/attributsV2';
import { octetsMiniV2 } from '../../../tests/fixtures/baseV2';
import type { ModificationEspece } from '../especes/modification';
import { construireCellule } from './cellules';
import { lireClasseurV2 } from './lectureV2';
import { modifierEspece } from './modifierEspece';

vi.mock('./cellules', async (importOriginal) => {
  const reel = await importOriginal<typeof import('./cellules')>();
  return { ...reel, construireCellule: vi.fn(reel.construireCellule) };
});

const modification: ModificationEspece = {
  ligne: 2,
  code: 'SIL',
  espece: 'Silva specimen',
  champs: {
    seuilMinimal: {
      avant: { etat: 'renseigne', valeur: 20 },
      apres: { type: 'nombre', valeur: 30 },
    },
  },
};

let octets: Uint8Array;

beforeAll(async () => {
  octets = await avecEspeces(octetsMiniV2(), [
    { code: 'SIL', espece: 'Silva specimen', attributs: { seuilMinimal: 20 } },
  ]);
}, 120_000);

describe('modifierEspece, relecture', () => {
  it('refuse une cellule écrite avec une autre valeur, même si le patch est réversible', async () => {
    const bouchon = vi.mocked(construireCellule);
    bouchon.mockClear();
    bouchon.mockImplementationOnce((ref, style) => `<c r="${ref}" s="${style}"><v>31</v></c>`);
    await expect(modifierEspece(octets, modification)).rejects.toMatchObject({
      name: 'ErreurEcriture',
      code: 'relecture',
    });
    expect(bouchon).toHaveBeenCalledTimes(1);
  });

  it('accepte la même modification quand la valeur écrite est la bonne', async () => {
    const { bytes } = await modifierEspece(octets, modification);
    const lu = await lireClasseurV2(bytes);
    expect(lu.attributsEspeces[0]!.seuilMinimal).toEqual({ etat: 'renseigne', valeur: 30 });
  });
});
