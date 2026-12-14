import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CompletionLigne } from '../../src/domaine/xlsx/completerLigne';
import { calculerVue, type LotCalcule } from '../../src/domaine/stock/vueLots';
import { lireClasseurV2 } from '../../src/domaine/xlsx/lectureV2';
import { appliquerOperation } from '../../src/domaine/xlsx/operation';
import { serieDepuisIso } from '../../src/domaine/dates/serie';

// Base v2 écrite par Excel : les gestes de la phase 7 sont rejoués en mémoire, le fichier n'est
// jamais écrit. Sur le poste de développement seulement (donnees/ est ignoré par git).
const V2 = process.env['SIRAS_V2'] ?? 'donnees/migration/Stock_graines_v2.xlsx';

if (!existsSync(V2)) {
  console.warn(`gestes-reels sautés : ${V2} absent (normal hors du poste de développement).`);
}

const texte = (valeur: string) => ({ type: 'texte', valeur }) as const;
const nombre = (valeur: number) => ({ type: 'nombre', valeur }) as const;
const date = (serie: number) => ({ type: 'date', serie }) as const;
// Date fixe : le test ne dépend pas du jour où il tourne.
const aujourdhui = serieDepuisIso('2026-12-14') as number;

describe.skipIf(!existsSync(V2))('gestes sur la vraie base v2', () => {
  let octets: Uint8Array;
  let classeur: Awaited<ReturnType<typeof lireClasseurV2>>;
  let lots: readonly LotCalcule[];
  let uniques: readonly LotCalcule[];

  beforeAll(async () => {
    octets = new Uint8Array(readFileSync(V2));
    classeur = await lireClasseurV2(octets);
    lots = calculerVue(classeur).lots;
    uniques = lots.filter((l) => !l.identifiantEnDouble && l.lot.identifiant !== '');
    const n = (f: string) => uniques.filter((l) => l.famille === f).length;
    console.log(
      `candidats : a_trier ${n('a_trier')}, masse_inconnue ${n('masse_inconnue')}, disponible ${n('disponible')}, clotures ${uniques.filter((l) => l.lot.cloture !== null && l.lot.clotureAnnulee === null).length}`,
    );
  }, 120_000);

  it('tri : la masse triée se complète sur un lot À trier', async ({ skip }) => {
    const lot = uniques.find((l) => l.famille === 'a_trier');
    skip(!lot, 'aucun lot À trier dans la base : cas non applicable');
    if (!lot) throw new Error('inatteignable');
    const c: CompletionLigne = {
      table: 'TabStock',
      identifiant: lot.lot.identifiant,
      ligneAttendue: lot.ligne,
      attendu: { 'Masse triée (g)': null, Clôture: null },
      valeurs: { 'Masse triée (g)': nombre(100), 'Date de tri': date(aujourdhui) },
    };
    const r = await appliquerOperation(octets, { completions: [c], ajouts: [] });
    expect(r.lignesCompletees).toEqual([lot.ligne]);
  }, 120_000);

  it('masse inconnue : la masse triée se complète', async ({ skip }) => {
    const lot = uniques.find((l) => l.famille === 'masse_inconnue');
    skip(!lot, 'aucun lot à masse inconnue : cas non applicable');
    if (!lot) throw new Error('inatteignable');
    const c: CompletionLigne = {
      table: 'TabStock',
      identifiant: lot.lot.identifiant,
      ligneAttendue: lot.ligne,
      attendu: { 'Masse triée (g)': null, Clôture: null },
      valeurs: { 'Masse triée (g)': nombre(100) },
    };
    const r = await appliquerOperation(octets, { completions: [c], ajouts: [] });
    expect(r.lignesCompletees).toEqual([lot.ligne]);
  }, 120_000);

  it('fusion : clôture du lot source et deux mouvements en une opération', async ({ skip }) => {
    const dispo = uniques.filter((l) => l.famille === 'disponible' && (l.restantG ?? 0) > 0);
    const [source, cible] = dispo;
    skip(!source || !cible, 'moins de deux lots disponibles : cas non applicable');
    if (!source || !cible) throw new Error('inatteignable');
    const g = source.restantG as number;
    const mvt = (id: string, masse: number, type: string, remarque: string) => ({
      table: 'TabMouvements' as const,
      valeurs: {
        Identifiant: texte(id),
        Date: date(aujourdhui),
        'Type de mouvement': texte(type),
        'Porte sur': texte('trié'),
        'Masse (g)': nombre(masse),
        Remarques: texte(remarque),
      },
    });
    const r = await appliquerOperation(octets, {
      completions: [
        {
          table: 'TabStock',
          identifiant: source.lot.identifiant,
          ligneAttendue: source.ligne,
          attendu: { Clôture: null },
          valeurs: {
            Clôture: texte('Fusionné'),
            'Fusionné dans': texte(cible.lot.identifiant),
            'Date de clôture': date(aujourdhui),
          },
        },
      ],
      ajouts: [
        mvt(source.lot.identifiant, g, 'fusion sortie', `Fusion dans ${cible.lot.identifiant}`),
        mvt(cible.lot.identifiant, -g, 'fusion entrée', `Fusion depuis ${source.lot.identifiant}`),
      ],
    });
    const p = classeur.premiereLigneLibre.TabMouvements as number;
    expect(r.lignes.TabMouvements).toEqual([p, p + 1]);
    expect(r.lignesCompletees).toEqual([source.ligne]);
  }, 120_000);

  it("annulation : la clôture d'un lot clôturé s'annule", async ({ skip }) => {
    const lot = uniques.find((l) => l.lot.cloture !== null && l.lot.clotureAnnulee === null);
    skip(!lot, 'aucun lot clôturé : cas non applicable');
    if (!lot) throw new Error('inatteignable');
    const c: CompletionLigne = {
      table: 'TabStock',
      identifiant: lot.lot.identifiant,
      ligneAttendue: lot.ligne,
      attendu: { Clôture: 'rempli', 'Clôture annulée': null },
      valeurs: { 'Clôture annulée': date(aujourdhui) },
    };
    const r = await appliquerOperation(octets, { completions: [c], ajouts: [] });
    expect(r.lignesCompletees).toEqual([lot.ligne]);
  }, 120_000);
});
