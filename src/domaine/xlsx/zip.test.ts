import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../../tests/fixtures/chemins';
import { lireTexte, ouvrirClasseur, regenererClasseur } from './zip';
import { ErreurLecture } from './erreurs';

const octets = () => new Uint8Array(readFileSync(CHEMIN_MINI));

describe('zip du classeur', () => {
  it('un aller-retour sans remplacement conserve chaque partie octet pour octet, dans le même ordre', async () => {
    const origine = await ouvrirClasseur(octets());
    const regenere = await ouvrirClasseur(await regenererClasseur(origine, new Map()));
    expect(regenere.ordre).toEqual(origine.ordre);
    for (const chemin of origine.ordre) {
      expect(regenere.parties.get(chemin)).toEqual(origine.parties.get(chemin));
    }
  });

  it('remplace une partie et laisse les autres intactes', async () => {
    const origine = await ouvrirClasseur(octets());
    const regenere = await ouvrirClasseur(
      await regenererClasseur(origine, new Map([['docProps/app.xml', '<x>é</x>']])),
    );
    expect(lireTexte(regenere, 'docProps/app.xml')).toBe('<x>é</x>');
    expect(regenere.parties.get('xl/workbook.xml')).toEqual(origine.parties.get('xl/workbook.xml'));
  });

  it("lève partie_absente quand la partie n'existe pas", async () => {
    const origine = await ouvrirClasseur(octets());
    expect(() => lireTexte(origine, 'xl/inexistant.xml')).toThrowError(ErreurLecture);
  });

  it('refuse un fichier qui n’est pas un zip', async () => {
    await expect(ouvrirClasseur(new Uint8Array([1, 2, 3]))).rejects.toBeInstanceOf(ErreurLecture);
  });
});
