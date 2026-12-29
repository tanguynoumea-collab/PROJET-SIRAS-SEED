// Fabriques de lots, mouvements, tests et classeurs v2 pour les tests (données 100 % fictives).
// Jamais importé par src/.
import type {
  AttributsEspece,
  ClasseurV2,
  ListesV2,
  LotV2,
  MouvementV2,
  NomTableV2,
  TestV2,
} from '../../src/domaine/modele/typesV2';
import {
  CLOTURES,
  MOTIFS_CLOTURE,
  PORTE_SUR,
  TYPES_MOUVEMENT,
  TYPES_TEST,
} from '../../src/domaine/stock/valeursV2';
import type { SchemaTableGenerique } from '../../src/domaine/xlsx/schema';

export function lotV2(ligne: number, extra: Partial<LotV2> = {}): LotV2 {
  return {
    ligne,
    identifiant: `EXA-${250000 + ligne}`,
    numeroLot: String(250000 + ligne),
    espece: 'Exemplum montanum',
    dateReception: 45900 + ligne,
    commune: 'Commune Nord',
    site: 'Site A',
    client: null,
    secondClient: null,
    collecteur: null,
    masseBruteG: 1000,
    masseTrieeG: 500,
    dateTri: null,
    nombreSacs: null,
    lieuStockage: null,
    ancienNumero: null,
    cloture: null,
    motifCloture: null,
    fusionneDans: null,
    dateCloture: null,
    clotureAnnulee: null,
    remarques: null,
    ...extra,
  };
}

export function mouvementV2(ligne: number, extra: Partial<MouvementV2> = {}): MouvementV2 {
  return {
    ligne,
    identifiant: null,
    date: 46000,
    typeMouvement: 'sortie chantier',
    porteSur: 'trié',
    masseG: 10,
    destination: null,
    remarques: null,
    numeroLotV1: null,
    ...extra,
  };
}

export function testV2(ligne: number, extra: Partial<TestV2> = {}): TestV2 {
  return {
    ligne,
    identifiant: null,
    date: 46000,
    type: 'comptage',
    grainesParGramme: 50,
    tauxGermination: null,
    source: null,
    remarques: null,
    ...extra,
  };
}

export function listesV2(extra: Partial<ListesV2> = {}): ListesV2 {
  return {
    especes: [{ code: 'EXA', espece: 'Exemplum montanum' }],
    communes: ['Commune Nord'],
    sites: [{ commune: 'Commune Nord', site: 'Site A' }],
    destinations: ['Chantier X'],
    lieuxStockage: ['Local 1'],
    clients: ['Client fictif'],
    collecteurs: ['Équipe fictive'],
    typesMouvement: [...TYPES_MOUVEMENT],
    porteSur: [...PORTE_SUR],
    clotures: [...CLOTURES],
    motifs: [...MOTIFS_CLOTURE],
    typesTest: [...TYPES_TEST],
    ...extra,
  };
}

/** Une espèce fictive, tous attributs non renseignés sauf ceux de `extra`. */
export function attributsV2(
  ligne: number,
  espece: string,
  extra: Partial<AttributsEspece> = {},
): AttributsEspece {
  const vide = { etat: 'non_renseigne' } as const;
  return {
    ligne,
    code: null,
    espece,
    famille: vide,
    port: vide,
    endemisme: vide,
    milieu: vide,
    typeGraine: vide,
    dureeConservation: vide,
    seuilMinimal: vide,
    ...extra,
  };
}

function schemaMinimal(nom: string): SchemaTableGenerique {
  return {
    nom,
    feuille: nom,
    cheminFeuille: `xl/worksheets/${nom}.xml`,
    cheminTable: `xl/tables/${nom}.xml`,
    ref: 'A1:A2',
    premiereLigne: 2,
    derniereLigne: 2,
    colonnes: [],
  };
}

export function classeurV2(
  lots: LotV2[],
  mouvements: MouvementV2[] = [],
  tests: TestV2[] = [],
  listes: ListesV2 = listesV2(),
  attributs?: AttributsEspece[],
): ClasseurV2 {
  const libre = (l: readonly { ligne: number }[]): number =>
    l.reduce((m, x) => Math.max(m, x.ligne), 1) + 1;
  const noms: NomTableV2[] = ['TabStock', 'TabMouvements', 'TabTests'];
  const schemas = Object.fromEntries(noms.map((n) => [n, schemaMinimal(n)])) as Record<
    NomTableV2,
    SchemaTableGenerique
  >;
  return {
    lots,
    mouvements,
    tests,
    listes,
    attributsEspeces:
      attributs ?? listes.especes.map((e, i) => attributsV2(i + 2, e.espece, { code: e.code })),
    schemas,
    premiereLigneLibre: {
      TabStock: libre(lots),
      TabMouvements: libre(mouvements),
      TabTests: libre(tests),
    },
  };
}
