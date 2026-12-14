import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../../../tests/fixtures/chemins';
import { ErreurLecture, lireClasseur } from './lecture';
import { lireTexte, ouvrirClasseur, regenererClasseur } from '../../xlsx/zip';

const octets = () => new Uint8Array(readFileSync(CHEMIN_MINI));

describe('lecture du mini-classeur', () => {
  it('lit 10 lots, 4 sorties et 6 espèces', async () => {
    const c = await lireClasseur(octets());
    expect(c.lots).toHaveLength(10);
    expect(c.sorties).toHaveLength(4);
    expect(c.listes.especes).toHaveLength(6);
    expect(c.listes.especes[0]).toEqual({ nomLatin: 'Acacia spirorbis', code: 'ASP' });
    expect(c.listes.sites).toEqual(['Site Nord', 'Site Sud', 'Site Est']);
    expect(c.listes.destinations).toEqual(['Chantier 1', 'Pépinière']);
  });

  it('lit le numéro de lot en chaîne et les cases vides en null', async () => {
    const c = await lireClasseur(octets());
    const rang = c.lots.find((l) => l.numeroLot === '265303');
    expect(rang).toBeDefined();
    expect(typeof rang?.numeroLot).toBe('string');
    const sansMasse = c.lots.find((l) => l.numeroLot === '250104');
    expect(sansMasse?.masseTrieeG).toBeNull();
    const zero = c.lots.find((l) => l.numeroLot === '250102');
    expect(zero?.masseTrieeG).toBe(0);
    expect(zero?.remarques).toContain("Masse triée d'origine");
    expect(c.lots[0]).toMatchObject({ ligne: 2, numeroLot: '265301', tauxGermination: 0.85 });
  });

  it('garde les doublons et les espèces hors liste tels quels', async () => {
    const c = await lireClasseur(octets());
    expect(c.lots.filter((l) => l.numeroLot === '250101')).toHaveLength(2);
    expect(c.lots.some((l) => l.espece === 'Espèce inconnue')).toBe(true);
  });

  it('lit la rectification négative', async () => {
    const c = await lireClasseur(octets());
    expect(c.sorties.map((s) => s.poidsFourniG)).toEqual([20, 15.5, -10, 5]);
  });

  it('calcule les premières lignes libres', async () => {
    const c = await lireClasseur(octets());
    expect(c.premiereLigneLibre).toEqual({ stock: 12, sorties: 6 });
  });

  it("n'expose aucune valeur de colonne à formule", async () => {
    const c = await lireClasseur(octets());
    const cles = Object.keys(c.lots[0] ?? {});
    expect(cles).not.toContain('masseRestante');
    expect(cles).not.toContain('codeEspece');
    expect(cles).not.toContain('grainesDisponibles');
  });

  it('lève entete_manquante quand un en-tête de TabStock est renommé', async () => {
    const zip = await ouvrirClasseur(octets());
    const table = lireTexte(zip, 'xl/tables/table1.xml').replace(
      'name="Collecteur"',
      'name="Equipe"',
    );
    const abime = await regenererClasseur(zip, new Map([['xl/tables/table1.xml', table]]));
    await expect(lireClasseur(abime)).rejects.toMatchObject({
      name: 'ErreurLecture',
      code: 'entete_manquante',
    });
    await expect(lireClasseur(abime)).rejects.toBeInstanceOf(ErreurLecture);
  });

  it('lève table_absente quand TabSorties disparaît', async () => {
    const zip = await ouvrirClasseur(octets());
    const table = lireTexte(zip, 'xl/tables/table2.xml').replace(
      'name="TabSorties"',
      'name="Autre"',
    );
    const abime = await regenererClasseur(zip, new Map([['xl/tables/table2.xml', table]]));
    await expect(lireClasseur(abime)).rejects.toMatchObject({ code: 'table_absente' });
  });
});
