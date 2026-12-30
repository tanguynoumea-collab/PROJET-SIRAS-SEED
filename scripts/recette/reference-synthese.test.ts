import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calculerSynthese } from '../../src/domaine/stock/syntheseStock';
import type { Synthese } from '../../src/domaine/stock/syntheseTypes';
import { calculerVue } from '../../src/domaine/stock/vueLots';
import { lireClasseurV2 } from '../../src/domaine/xlsx/lectureV2';
import { lireTables } from '../../src/domaine/xlsx/tables';
import { AUJOURDHUI_SYNTHESE, baseSyntheseV2 } from '../../tests/fixtures/baseSyntheseV2';
import { aplatirSynthese, comparer } from './comparer-synthese';
import { calculerReference } from './reference-synthese';

const RUBRIQUES = [
  'especes',
  'horsListe',
  'sousSeuil',
  'depasses',
  'histogramme',
  'aCompleter',
  'suivi',
] as const;

async function calculs(octets: Uint8Array) {
  const classeur = await lireClasseurV2(octets);
  const { tables } = await lireTables(octets, {
    tables: ['TabStock', 'TabMouvements', 'TabTests', 'TabEspeces'],
    saisieSeulement: true,
  });
  const synthese = calculerSynthese(
    calculerVue(classeur),
    classeur.attributsEspeces,
    AUJOURDHUI_SYNTHESE,
  );
  return {
    classeur,
    brute: synthese,
    synthese: aplatirSynthese(synthese),
    reference: calculerReference(tables, AUJOURDHUI_SYNTHESE),
  };
}

function ok<T>(carte: { ok: true; valeur: T } | { ok: false }): T {
  if (!carte.ok) throw new Error('Carte en échec.');
  return carte.valeur;
}

describe('parité de la synthèse avec le calcul de référence (D-14)', () => {
  it('base fictive : aucun écart, et chaque rubrique a de la matière', async () => {
    const { synthese, reference } = await calculs(await baseSyntheseV2());
    const resultat = comparer(synthese, reference);

    expect(resultat.map((r) => r.rubrique)).toEqual(RUBRIQUES);
    for (const r of resultat) {
      expect(r.ecarts, r.rubrique).toBe(0);
      expect(r.elements, r.rubrique).toBeGreaterThan(0);
    }
    // « aCompleter » a toujours sept champs : on exige que chacun compte quelque chose.
    for (const [champ, valeur] of Object.entries(reference.aCompleter)) {
      expect(valeur, champ).toBeGreaterThan(0);
    }
    expect(reference.sousSeuil.some((l) => l.aVerifier)).toBe(true);
    expect(reference.especes.some((e) => e.plants === null)).toBe(true);
    expect(reference.histogramme.at(-1)?.annee).toBeNull();
    // Le suivi : chaque champ a de la matière.
    expect(reference.suivi.seuils).toBeGreaterThan(0);
    expect(reference.suivi.durees).toBeGreaterThan(0);
    expect(reference.suivi.sansDuree.length).toBeGreaterThan(0);
    expect(reference.suivi.plusDeLots?.lots).toBeGreaterThan(0);
    for (const d of reference.depasses) {
      expect(d.dureeMois).toBeGreaterThan(0);
      expect(d.ageMois).toBeGreaterThanOrEqual(d.dureeMois);
    }
  });

  it('premier jour, sans aucun attribut : aucun écart', async () => {
    const { synthese, reference } = await calculs(await baseSyntheseV2({ sansAttributs: true }));
    for (const r of comparer(synthese, reference)) expect(r.ecarts, r.rubrique).toBe(0);
    expect(reference.sousSeuil).toEqual([]);
    expect(reference.depasses).toEqual([]);
    expect(reference.aCompleter.especesRenseignees).toBe(0);
  });

  it('signale un écart quand un lot manque à la synthèse', async () => {
    const octets = await baseSyntheseV2();
    const { classeur, reference } = await calculs(octets);
    const ampute = {
      ...classeur,
      lots: classeur.lots.filter((l) => l.identifiant !== 'TST-261201'),
    };
    const faussee = aplatirSynthese(
      calculerSynthese(calculerVue(ampute), classeur.attributsEspeces, AUJOURDHUI_SYNTHESE),
    );
    expect(comparer(faussee, reference).some((r) => r.ecarts > 0)).toBe(true);
  });

  const falsifications: [string, 'depasses' | 'suivi', (s: Synthese) => void][] = [
    ['un âge', 'depasses', (s) => void (ok(s.vieillissement).depasses[0]!.ageMois += 1)],
    ['une durée', 'depasses', (s) => void (ok(s.vieillissement).depasses[0]!.dureeMois += 1)],
    ['le compte des seuils', 'suivi', (s) => void (ok(s.sousSeuil).suivies += 1)],
    ['le compte des durées', 'suivi', (s) => void (ok(s.vieillissement).especesSuivies += 1)],
    ['les espèces sans durée', 'suivi', (s) => void ok(s.vieillissement).especesSansDuree.pop()],
    ['l’espèce la plus fournie', 'suivi', (s) => void (ok(s.stock).plusDeLots!.lots += 1)],
  ];

  it.each(falsifications)('signale un écart quand %s est faussé', async (_, rubrique, fausser) => {
    const { brute, reference } = await calculs(await baseSyntheseV2());
    fausser(brute);
    const resultat = comparer(aplatirSynthese(brute), reference);
    expect(resultat.filter((r) => r.ecarts > 0).map((r) => [r.rubrique, r.ecarts])).toEqual([
      [rubrique, 1],
    ]);
  });

  it('la référence n’importe que des types du lecteur de cellules', () => {
    const source = readFileSync('scripts/recette/reference-synthese.ts', 'utf8');
    const imports = source.split('\n').filter((l) => /^\s*(import|export .* from)\b/.test(l));
    expect(imports.map((l) => l.trim())).toEqual([
      "import type { LigneLue, ValeurLue } from '../../src/domaine/xlsx/tables';",
    ]);
    expect(source).not.toMatch(/domaine\/(stock|dates|recherche|especes)|import\(|require\(/);
  });
});
