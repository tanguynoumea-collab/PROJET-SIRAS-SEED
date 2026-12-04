import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { indexerLots } from '../../src/domaine/recherche/indexer';
import { rechercher } from '../../src/domaine/recherche/rechercher';
import { lireClasseur } from '../../src/domaine/xlsx/lecture';

const BASE = process.env['SIRAS_BASE'] ?? 'donnees/prepare/Stock_graines_base_v1.xlsx';

describe.skipIf(!existsSync(BASE))('recherche sur la base réelle', () => {
  it('indexe 2801 lots avec les statuts attendus et répond en moins de 50 ms', async () => {
    const c = await lireClasseur(new Uint8Array(readFileSync(BASE)));
    const index = indexerLots(c);
    expect(index.lignes).toHaveLength(2801);
    const n = (t: string): number => index.lignes.filter((l) => l.statut.type === t).length;
    expect([n('connu'), n('inconnu'), n('epuise')]).toEqual([745, 1790, 266]);
    const doubles = index.lignes.filter((l) => l.numeroEnDouble).length;
    console.log(`Lignes en double : ${doubles}`);
    // 45 lignes constatées (le plan en attendait 48) : 2801 lots - 2777 numéros distincts = 24 excédents.
    const numerosEnDouble = new Set(
      index.lignes.filter((l) => l.numeroEnDouble).map((l) => l.numeroLot),
    );
    console.log(`Numéros en double : ${numerosEnDouble.size}`);
    expect(doubles).toBe(45);
    expect(numerosEnDouble.size).toBe(21);

    const avecSorties = [...numerosEnDouble].filter((x) => index.sortiesParNumero.has(x));
    console.log(`Numéros en double avec sorties : ${avecSorties.length}`);
    expect(avecSorties.length).toBe(1);

    // La base ne contient aucun Agathis de 2019 : on vérifie l'ET sur une année présente.
    for (const annee of [2019, 2021]) {
      const r = rechercher(index, `agathis ${annee}`);
      if (annee === 2021) expect(r.length).toBeGreaterThan(0);
      for (const l of r) {
        expect(l.annees.has(annee)).toBe(true);
        expect(l.haystack).toContain('agathis');
      }
    }
    for (const q of ['agathis', 'asi', '2021', '26 49', 'routine', 'agathis 2019']) {
      const t0 = performance.now();
      const res = rechercher(index, q);
      const ms = performance.now() - t0;
      console.log(`"${q}" : ${res.length} résultats, ${ms.toFixed(2)} ms`);
      expect(ms).toBeLessThan(50);
    }
  });
});
