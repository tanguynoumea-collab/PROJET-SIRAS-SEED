// Parité : la vue calculée par l'app égale le cache Excel de la fixture v2 (GERM-02), zéro écart.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI_V2 } from '../../../tests/fixtures/chemins';
import { lireClasseurV2 } from '../xlsx/lectureV2';
import { lireTables, type ValeurLue } from '../xlsx/tables';
import { calculerVue } from './vueLots';

const cache = (v: ValeurLue | undefined): ValeurLue => (v === undefined || v === '' ? null : v);

describe('parité vue / cache Excel (fixture v2)', () => {
  it('zéro écart sur les colonnes calculées', async () => {
    const octets = new Uint8Array(readFileSync(resolve(CHEMIN_MINI_V2)));
    const vue = calculerVue(await lireClasseurV2(octets));
    const { tables } = await lireTables(octets, { tables: ['TabStock'] });
    const lignes = tables.get('TabStock')!.lignes.filter((l) => l.valeurs['Identifiant'] !== null);
    expect(lignes).toHaveLength(vue.lots.length);
    expect(lignes.length).toBe(29);

    const ecarts: string[] = [];
    for (const ligne of lignes) {
      const lc = vue.parLigne.get(ligne.ligne);
      if (lc === undefined) {
        ecarts.push(`ligne ${ligne.ligne} absente de la vue`);
        continue;
      }
      const attendu: Record<string, ValeurLue> = {
        'Restant trié (g)': lc.restantG,
        Statut: lc.statut,
        'Dernier comptage': lc.dernierComptage?.date ?? null,
        'Graines par gramme': lc.dernierComptage?.valeur ?? null,
        'Dernier test de germination': lc.dernierTestGermination?.date ?? null,
        'Taux de germination': lc.dernierTestGermination?.valeur ?? null,
        'Graines disponibles': lc.grainesDisponibles,
      };
      for (const [colonne, ts] of Object.entries(attendu)) {
        const excel = cache(ligne.valeurs[colonne]);
        const egal =
          typeof ts === 'number' && typeof excel === 'number'
            ? Math.abs(ts - excel) < 1e-9
            : ts === excel;
        if (!egal) {
          ecarts.push(
            `${lc.lot.identifiant} | ${colonne} | app ${String(ts)} | Excel ${String(excel)}`,
          );
        }
      }
    }
    expect(ecarts).toEqual([]);
  }, 60_000);
});
