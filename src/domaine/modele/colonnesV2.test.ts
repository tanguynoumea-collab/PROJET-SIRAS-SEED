import { describe, expect, it } from 'vitest';
import { CLES_ATTRIBUTS } from '../especes/attributs';
import { ENTETES_V2, LIGNES_MIN, SPEC_V2, colonnesSaisie, tableV2 } from './colonnesV2';
import { instructionsV2 } from './instructionsV2';

const toutesColonnes = SPEC_V2.tables.flatMap((t) => t.colonnes.map((c) => ({ t, c })));

describe('ENTETES_V2', () => {
  for (const nom of ['TabStock', 'TabMouvements', 'TabTests'] as const) {
    it(`est en bijection avec les colonnes de ${nom}`, () => {
      const colonnes = tableV2(nom).colonnes;
      const entetes: Readonly<Record<string, string>> = ENTETES_V2[nom];
      expect(Object.keys(entetes).sort()).toEqual(colonnes.map((c) => c.cle).sort());
      for (const c of colonnes) expect(entetes[c.cle]).toBe(c.entete);
    });
  }

  it("marque les sept colonnes complétables du Stock, dans l'ordre du classeur", () => {
    expect(
      tableV2('TabStock')
        .colonnes.filter((c) => c.completable)
        .map((c) => c.entete),
    ).toEqual([
      'Masse triée (g)',
      'Date de tri',
      'Clôture',
      'Motif de clôture',
      'Fusionné dans',
      'Date de clôture',
      'Clôture annulée',
    ]);
  });
});

describe('colonnes modifiables', () => {
  const modifiables = toutesColonnes.filter(({ c }) => c.modifiable);

  it('sont les sept attributs de TabEspeces, et eux seuls dans tout le classeur', () => {
    expect(modifiables.map(({ c }) => c.entete)).toEqual([
      'Famille',
      'Port',
      'Endémisme',
      'Milieu',
      'Type de graine',
      'Durée de conservation (mois)',
      'Seuil minimal (g)',
    ]);
    expect(new Set(modifiables.map(({ t }) => t.nom))).toEqual(new Set(['TabEspeces']));
    expect(modifiables.map(({ c }) => c.cle)).toEqual([...CLES_ATTRIBUTS]);
  });

  it('excluent Code et Espèce, et ne recoupent pas les colonnes complétables', () => {
    for (const cle of ['code', 'espece']) {
      const c = tableV2('TabEspeces').colonnes.find((x) => x.cle === cle);
      expect(c).toBeDefined();
      expect(c?.modifiable).toBeUndefined();
    }
    expect(toutesColonnes.filter(({ c }) => c.completable && c.modifiable)).toEqual([]);
  });

  it("ne changent pas le texte de l'onglet Instructions", () => {
    const sansMarqueur = {
      ...SPEC_V2,
      tables: SPEC_V2.tables.map((t) => ({
        ...t,
        colonnes: t.colonnes.map((c) => {
          const copie = { ...c };
          delete copie.modifiable;
          return copie;
        }),
      })),
    };
    expect(instructionsV2(SPEC_V2)).toEqual(instructionsV2(sansMarqueur));
  });
});

describe('SPEC_V2', () => {
  it('liste exactement les feuilles attendues, sans Assistant', () => {
    expect(SPEC_V2.feuilles).toEqual([
      'Instructions',
      'Stock',
      'Mouvements',
      'Tests',
      'Espèces',
      'Sites',
      'Listes',
      'Reprise v1',
    ]);
    expect(JSON.stringify(SPEC_V2)).not.toContain('Assistant');
  });

  it('a des en-têtes uniques et sans caractère interdit', () => {
    for (const t of SPEC_V2.tables) {
      const entetes = t.colonnes.map((c) => c.entete);
      expect(new Set(entetes).size).toBe(entetes.length);
      for (const e of entetes) expect(e).not.toMatch(/[[\]#'\n]/);
    }
  });

  it('place la saisie avant les colonnes calculées dans TabStock', () => {
    const roles = tableV2('TabStock').colonnes.map((c) => c.role);
    const premiere = roles.indexOf('calculee');
    expect(premiere).toBeGreaterThan(0);
    expect(roles.slice(premiere).every((r) => r === 'calculee')).toBe(true);
  });

  it('relie chaque liste à un nom, et chaque nom à une colonne existante', () => {
    const noms = new Map(SPEC_V2.noms.map((n) => [n.nom, n]));
    for (const { c } of toutesColonnes)
      if (c.liste !== undefined) expect(noms.has(c.liste)).toBe(true);
    for (const n of SPEC_V2.noms) {
      expect(n.nom).not.toMatch(/[(,;]/);
      if (!n.nom.startsWith('Liste_')) continue;
      const t = tableV2(n.table ?? '');
      const i = t.colonnes.findIndex((c) => c.entete === n.entete);
      expect(i).toBeGreaterThanOrEqual(0);
      const m =
        /^='([^']+)'!\$([A-Z]+)\$2:INDEX\('[^']+'!\$([A-Z]+):\$([A-Z]+),COUNTA\('[^']+'!\$([A-Z]+):\$([A-Z]+)\)\)$/.exec(
          n.refersTo,
        );
      expect(m).not.toBeNull();
      expect(m?.[1]).toBe(t.feuille);
      expect(new Set(m?.slice(2)).size).toBe(1);
      // La lettre est celle de l'ancre + index de la colonne.
      const base = t.ancre.charCodeAt(0) - 65 + i;
      expect(m?.[2]).toBe(String.fromCharCode(65 + base));
    }
    expect(noms.get('SIRAS_FORMAT')?.refersTo).toBe('="2"');
  });

  it('cite des colonnes existantes dans les formules', () => {
    for (const t of SPEC_V2.tables) {
      for (const c of t.colonnes) {
        for (const m of (c.formule ?? '').matchAll(/\[@\[([^\]]+)\]\]/g)) {
          expect(t.colonnes.map((x) => x.entete)).toContain(m[1]);
        }
        for (const m of (c.formule ?? '').matchAll(/(Tab[A-Za-z0-9]+)\[([^\]@#]+)\]/g)) {
          expect(tableV2(m[1] ?? '').colonnes.map((x) => x.entete)).toContain(m[2]);
        }
      }
    }
  });

  it('évite les fonctions dépendantes de la langue ou de la version', () => {
    const interdit =
      /(?<![A-Z_.])(TEXT|VALUE|ISBLANK|TEXTJOIN|XLOOKUP|FILTER|LET|IFS|MAXIFS|MINIFS|CONCAT)\(/;
    for (const t of SPEC_V2.tables) {
      for (const c of t.colonnes) {
        if (c.formule === undefined) continue;
        expect(c.formule).not.toMatch(interdit);
        if (t.nom === 'TabStock') expect(c.formule.startsWith('=IF(')).toBe(true);
      }
    }
  });

  it('fige les formules du restant et du statut', () => {
    const stock = tableV2('TabStock');
    const f = (cle: string): string | undefined =>
      stock.colonnes.find((c) => c.cle === cle)?.formule;
    expect(f('restantTrie')).toBe(
      '=IF([@[Identifiant]]="","",IF([@[Masse triée (g)]]="","",ROUND([@[Masse triée (g)]]-SUMIFS(TabMouvements[Masse (g)],TabMouvements[Identifiant],[@[Identifiant]],TabMouvements[Porte sur],"trié"),3)))',
    );
    expect(f('statut')).toBe(
      '=IF([@[Identifiant]]="","",IF(AND([@[Clôture]]<>"",[@[Clôture annulée]]=""),[@[Clôture]],IF(AND([@[Masse triée (g)]]="",[@[Masse brute (g)]]=""),"Masse inconnue",IF([@[Masse triée (g)]]="","À trier",IF([@[Restant trié (g)]]<=0,"Épuisé","Disponible")))))',
    );
  });

  it('fixe les lignes minimales et la saisie de TabMouvements', () => {
    expect(LIGNES_MIN).toEqual({ TabStock: 5000, TabMouvements: 10000, TabTests: 5000 });
    expect(colonnesSaisie(tableV2('TabMouvements'))).toHaveLength(8);
    expect(() => tableV2('TabInconnue')).toThrow();
  });
});

describe('instructionsV2', () => {
  const lignes = instructionsV2(SPEC_V2);
  const texte = lignes.join('\n').replace(/\p{Zs}/gu, ' ');

  it('cite chaque en-tête et les capacités', () => {
    for (const nom of ['TabStock', 'TabMouvements', 'TabTests']) {
      for (const c of tableV2(nom).colonnes) expect(texte).toContain(c.entete);
    }
    expect(texte).toContain('5 000');
    expect(texte).toContain('10 000');
    expect(texte).not.toContain('Assistant');
  });

  it("n'a aucune ligne interprétable comme une formule", () => {
    for (const l of lignes) expect(l).not.toMatch(/^[=+\-@]/);
  });
});
