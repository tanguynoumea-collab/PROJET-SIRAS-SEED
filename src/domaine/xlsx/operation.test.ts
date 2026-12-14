import { beforeAll, describe, expect, it } from 'vitest';
import { octetsMiniV2 } from '../../../tests/fixtures/baseV2';
import { calculerVue } from '../stock/vueLots';
import type { CompletionLigne } from './completerLigne';
import { MESSAGE_LOT_CHANGE } from './completerLigne';
import { comparerParties } from './integrite';
import { lireClasseurV2 } from './lectureV2';
import { appliquerOperation, type LigneAEcrire } from './operation';
import { lireSchemasTables } from './schema';
import { lireTexte, ouvrirClasseur } from './zip';

let v2: Uint8Array;
beforeAll(() => {
  v2 = octetsMiniV2();
});

const nombre = (valeur: number) => ({ type: 'nombre', valeur }) as const;
const date = (serie: number) => ({ type: 'date', serie }) as const;
const texte = (valeur: string) => ({ type: 'texte', valeur }) as const;

const tri = (identifiant = 'TST-260109', ligne = 10): CompletionLigne => ({
  table: 'TabStock',
  identifiant,
  ligneAttendue: ligne,
  attendu: { 'Masse triée (g)': null, Clôture: null },
  valeurs: { 'Masse triée (g)': nombre(1850), 'Date de tri': date(46370) },
});

const mouvement = (identifiant: string, masse: number, remarques: string): LigneAEcrire => ({
  table: 'TabMouvements',
  valeurs: {
    Identifiant: texte(identifiant),
    Date: date(46370),
    'Type de mouvement': texte(masse > 0 ? 'fusion sortie' : 'fusion entrée'),
    'Porte sur': texte('trié'),
    'Masse (g)': nombre(masse),
    Remarques: texte(remarques),
  },
});

const fusion = (ajouts: LigneAEcrire[] = []) => ({
  completions: [
    {
      table: 'TabStock',
      identifiant: 'TST-260101',
      ligneAttendue: 2,
      attendu: { Clôture: null },
      valeurs: {
        Clôture: texte('Fusionné'),
        'Fusionné dans': texte('TST-260114'),
        'Date de clôture': date(46370),
      },
    } satisfies CompletionLigne,
  ],
  ajouts:
    ajouts.length > 0
      ? ajouts
      : [
          mouvement('TST-260101', 60, 'Fusion dans TST-260114'),
          mouvement('TST-260114', -60, 'Fusion depuis TST-260101'),
        ],
});

const lot = async (octets: Uint8Array, id: string) => {
  const vue = calculerVue(await lireClasseurV2(octets));
  return vue.lots.find((l) => l.lot.identifiant === id)!;
};

describe('appliquerOperation', () => {
  it('complète le tri sur la ligne existante, seule la feuille Stock change', async () => {
    const r = await appliquerOperation(v2, { completions: [tri()], ajouts: [] });
    expect(r.lignesCompletees).toEqual([10]);
    expect(r.cheminsFeuilles).toHaveLength(1);
    const diff = comparerParties(await ouvrirClasseur(v2), await ouvrirClasseur(r.bytes));
    expect(diff.modifiees).toEqual(r.cheminsFeuilles);
    const l = await lot(r.bytes, 'TST-260109');
    expect(l.statut).toBe('Disponible');
    expect(l.restantG).toBe(1850);
  }, 60_000);

  it('accepte un identifiant dans une autre casse', async () => {
    const r = await appliquerOperation(v2, { completions: [tri('tst-260109')], ajouts: [] });
    expect(r.lignesCompletees).toEqual([10]);
  }, 60_000);

  it('refuse une mauvaise ligne attendue ou un identifiant inconnu', async () => {
    await expect(
      appliquerOperation(v2, { completions: [tri('TST-260109', 11)], ajouts: [] }),
    ).rejects.toMatchObject({ code: 'ligne_introuvable' });
    await expect(
      appliquerOperation(v2, { completions: [tri('TST-999999')], ajouts: [] }),
    ).rejects.toMatchObject({ code: 'ligne_introuvable' });
  }, 60_000);

  it('refuse un identifiant porté par deux lignes', async () => {
    const double = await appliquerOperation(v2, {
      completions: [],
      ajouts: [
        {
          table: 'TabStock',
          valeurs: { Identifiant: texte('TST-260109'), 'Numéro de lot': texte('260109') },
        },
      ],
    });
    await expect(
      appliquerOperation(double.bytes, { completions: [tri()], ajouts: [] }),
    ).rejects.toMatchObject({ code: 'identifiant_ambigu' });
  }, 60_000);

  it("refuse une précondition non tenue, et accepte l'annulation d'une clôture", async () => {
    const e = await appliquerOperation(v2, {
      completions: [
        {
          table: 'TabStock',
          identifiant: 'TST-260112',
          ligneAttendue: 13,
          attendu: { Clôture: null },
          valeurs: { 'Clôture annulée': date(46370) },
        },
      ],
      ajouts: [],
    }).catch((x: unknown) => x);
    expect(e).toMatchObject({ code: 'precondition_echouee', message: MESSAGE_LOT_CHANGE });

    const r = await appliquerOperation(v2, {
      completions: [
        {
          table: 'TabStock',
          identifiant: 'TST-260112',
          ligneAttendue: 13,
          attendu: { Clôture: 'rempli', 'Clôture annulée': null },
          valeurs: { 'Clôture annulée': date(46370) },
        },
      ],
      ajouts: [],
    });
    const apres = await lot(r.bytes, 'TST-260112');
    // Clôture annulée : le lot (masse triée 100 g, aucun mouvement) redevient Disponible avec 100 g restants.
    expect(apres.restantG).toBe(100);
    expect(apres.statut).toBe('Disponible');
  }, 60_000);

  it('fusionne en une opération : clôture du lot source et deux mouvements', async () => {
    const r = await appliquerOperation(v2, fusion());
    expect(r.lignes.TabMouvements).toEqual([18, 19]);
    expect(r.lignesCompletees).toEqual([2]);
    expect((await lot(r.bytes, 'TST-260101')).statut).toBe('Fusionné');
    expect((await lot(r.bytes, 'TST-260114')).restantG).toBe(150);
  }, 60_000);

  it("n'écrit rien quand un ajout ou une complétion est invalide", async () => {
    await expect(
      appliquerOperation(
        v2,
        fusion([
          mouvement('TST-260101', 60, 'x'),
          { table: 'TabMouvements', valeurs: { 'Masse (g)': texte('beaucoup') } },
        ]),
      ),
    ).rejects.toMatchObject({ code: 'valeur_invalide' });
    await expect(
      appliquerOperation(
        v2,
        fusion([{ table: 'TabMouvements', valeurs: { Inconnue: texte('x') } }]),
      ),
    ).rejects.toMatchObject({ code: 'colonne_inconnue' });
    await expect(
      appliquerOperation(v2, {
        completions: [
          {
            table: 'TabStock',
            identifiant: 'TST-260101',
            ligneAttendue: 2,
            attendu: {},
            valeurs: { 'Masse triée (g)': nombre(5) },
          },
        ],
        ajouts: [mouvement('TST-260101', 1, 'x')],
      }),
    ).rejects.toMatchObject({ code: 'cellule_non_vide' });
  }, 60_000);

  it('refuse à la relecture un reste de ligne qui a bougé', async () => {
    const zip = await ouvrirClasseur(v2);
    const schema = lireSchemasTables(zip).find((s) => s.nom === 'TabStock')!;
    const lettre = schema.colonnes.find((c) => c.entete === 'Identifiant')!.lettre;
    const ref = `${lettre}10`;
    expect(lireTexte(zip, schema.cheminFeuille)).toContain(`<c r="${ref}"`);
    await expect(
      appliquerOperation(
        v2,
        { completions: [tri()], ajouts: [] },
        {
          apresEcriture: (_c, xml) =>
            xml.replace(
              new RegExp(`<c r="${ref}"( s="[0-9]+")?[^>]*?(?:/>|>[\\s\\S]*?</c>)`),
              (_m, s: string | undefined) => `<c r="${ref}"${s ?? ''}/>`,
            ),
        },
      ),
    ).rejects.toMatchObject({ code: 'relecture' });
  }, 60_000);

  it('refuse une opération vide et deux complétions sur la même ligne', async () => {
    await expect(appliquerOperation(v2, { completions: [], ajouts: [] })).rejects.toMatchObject({
      code: 'valeur_invalide',
    });
    await expect(
      appliquerOperation(v2, { completions: [tri(), tri()], ajouts: [] }),
    ).rejects.toMatchObject({ code: 'valeur_invalide' });
  }, 60_000);
});
