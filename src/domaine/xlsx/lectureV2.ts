// Lecteur du format 2 : un seul appel à `lireTables`, colonnes de saisie seulement, projection par `cle` de SPEC_V2.
import type { ZodType } from 'zod';
import { LECTURE_ESPECES, projeterAttributs } from '../especes/attributs';
import { tableV2 } from '../modele/colonnesV2';
import { schemaLotV2, schemaMouvementV2, schemaTestV2 } from '../modele/schemasV2';
import {
  CHAMP_DE_CLE,
  type ClasseurV2,
  type ListesV2,
  type LotV2,
  type MouvementV2,
  type NomTableV2,
  type TestV2,
} from '../modele/typesV2';
import { ErreurLecture, MESSAGE_FORMAT_ANCIEN, MESSAGE_FORMAT_INCONNU } from './erreurs';
import { detecterFormat } from './format';
import type { SchemaTableGenerique } from './schema';
import { lireTables, type LigneLue, type TableLue, type ValeurLue } from './tables';
import { ouvrirClasseur } from './zip';

const TABLES_DONNEES: readonly NomTableV2[] = ['TabStock', 'TabMouvements', 'TabTests'];
const TABLES_LISTES = [
  'TabEspeces',
  'TabSites',
  'TabCommunes',
  'TabClients',
  'TabCollecteurs',
  'TabLieuxStockage',
  'TabDestinations',
  'TabTypesMouvement',
  'TabPorteSur',
  'TabClotures',
  'TabMotifs',
  'TabTypesTest',
] as const;
/** Listes à une colonne (TabEspeces et TabSites, à deux colonnes, se vérifient à part). */
const LISTES_UNE_COLONNE = [
  'TabCommunes',
  'TabClients',
  'TabCollecteurs',
  'TabLieuxStockage',
  'TabDestinations',
  'TabTypesMouvement',
  'TabPorteSur',
  'TabClotures',
  'TabMotifs',
  'TabTypesTest',
] as const satisfies readonly (typeof TABLES_LISTES)[number][];

function verifierEntetes(schema: SchemaTableGenerique, nom: NomTableV2): void {
  const attendu = tableV2(nom).colonnes.map((c) => ({
    entete: c.entete,
    calculee: c.role === 'calculee',
  }));
  const lu = schema.colonnes.map((c) => ({ entete: c.entete, calculee: c.calculee }));
  const n = Math.max(attendu.length, lu.length);
  for (let i = 0; i < n; i++) {
    const a = attendu[i];
    const l = lu[i];
    if (a === undefined || l === undefined || a.entete !== l.entete || a.calculee !== l.calculee) {
      const fautive = a?.entete ?? l?.entete ?? '?';
      throw new ErreurLecture(
        'entete_manquante',
        `Le tableau ${nom} ne correspond pas au format 2 (colonne « ${fautive} »).`,
      );
    }
  }
}

function verifierListe(schema: SchemaTableGenerique, entetes: readonly string[]): void {
  for (const e of entetes) {
    if (!schema.colonnes.some((c) => c.entete === e)) {
      throw new ErreurLecture(
        'entete_manquante',
        `Le tableau ${schema.nom} ne correspond pas au format 2 (colonne « ${e} »).`,
      );
    }
  }
}

function projeter(nom: NomTableV2, l: LigneLue): Record<string, ValeurLue> {
  const sortie: Record<string, ValeurLue> = { ligne: l.ligne };
  const champs = CHAMP_DE_CLE[nom];
  for (const col of tableV2(nom).colonnes) {
    const champ = champs[col.cle];
    if (champ === undefined) continue;
    sortie[champ] = l.valeurs[col.entete] ?? null;
  }
  return sortie;
}

function valider<T>(nom: NomTableV2, table: TableLue, schema: ZodType<T>): T[] {
  return table.lignes.map((l) => {
    const brut = projeter(nom, l);
    if (nom === 'TabStock' && brut.identifiant === null) {
      throw new ErreurLecture(
        'donnee_invalide',
        `La ligne ${l.ligne} du Stock n'a pas d'identifiant : la base ne peut pas être ouverte.`,
      );
    }
    const r = schema.safeParse(brut);
    if (!r.success) {
      throw new ErreurLecture(
        'donnee_invalide',
        `Tableau ${nom}, ligne ${l.ligne} : une valeur ne correspond pas au format de sa colonne.`,
      );
    }
    return r.data;
  });
}

function simples(table: TableLue | undefined, entete: string): string[] {
  const sortie: string[] = [];
  for (const l of table?.lignes ?? []) {
    const v = l.valeurs[entete];
    if (v !== null && v !== undefined) sortie.push(String(v));
  }
  return sortie;
}

function texteOuNull(v: ValeurLue | undefined): string | null {
  return v === null || v === undefined ? null : String(v);
}

export async function lireClasseurV2(bytes: Uint8Array): Promise<ClasseurV2> {
  const zip = await ouvrirClasseur(bytes);
  const format = detecterFormat(zip);
  if (format === 'v1') throw new ErreurLecture('format_ancien', MESSAGE_FORMAT_ANCIEN);
  if (format === 'inconnu') throw new ErreurLecture('format_inconnu', MESSAGE_FORMAT_INCONNU);

  // Code et Espèce restent hors de LECTURE_ESPECES, même à formule : les lire autrement changerait
  // `listes.especes`, donc SIRAS_EMPREINTE (D-12).
  const { tables, erreurs, formules } = await lireTables(bytes, {
    tables: [...TABLES_DONNEES, ...TABLES_LISTES],
    saisieSeulement: true,
    parCellule: LECTURE_ESPECES,
  });
  const table = (nom: string): TableLue => {
    const t = tables.get(nom);
    if (t === undefined) {
      throw new ErreurLecture(
        'table_absente',
        `Le tableau ${nom} est introuvable dans le classeur.`,
      );
    }
    return t;
  };

  for (const nom of TABLES_DONNEES) verifierEntetes(table(nom).schema, nom);
  verifierListe(table('TabEspeces').schema, ['Code', 'Espèce']);
  verifierListe(table('TabSites').schema, ['Commune', 'Site']);
  for (const nom of LISTES_UNE_COLONNE) {
    verifierListe(table(nom).schema, [tableV2(nom).colonnes[0]?.entete ?? '']);
  }

  const lots = valider<LotV2>('TabStock', table('TabStock'), schemaLotV2);
  const mouvements = valider<MouvementV2>(
    'TabMouvements',
    table('TabMouvements'),
    schemaMouvementV2,
  );
  const tests = valider<TestV2>('TabTests', table('TabTests'), schemaTestV2);

  const listes: ListesV2 = {
    especes: table('TabEspeces')
      .lignes.filter((l) => l.valeurs['Espèce'] !== null)
      .map((l) => ({ code: texteOuNull(l.valeurs['Code']), espece: String(l.valeurs['Espèce']) })),
    communes: simples(tables.get('TabCommunes'), 'Commune'),
    sites: table('TabSites')
      .lignes.filter((l) => l.valeurs['Site'] !== null)
      .map((l) => ({
        commune: texteOuNull(l.valeurs['Commune']),
        site: String(l.valeurs['Site']),
      })),
    clients: simples(tables.get('TabClients'), 'Client'),
    collecteurs: simples(tables.get('TabCollecteurs'), 'Collecteur'),
    lieuxStockage: simples(tables.get('TabLieuxStockage'), 'Lieu de stockage'),
    destinations: simples(tables.get('TabDestinations'), 'Destination'),
    typesMouvement: simples(tables.get('TabTypesMouvement'), 'Type de mouvement'),
    porteSur: simples(tables.get('TabPorteSur'), 'Porte sur'),
    clotures: simples(tables.get('TabClotures'), 'Clôture'),
    motifs: simples(tables.get('TabMotifs'), 'Motif de clôture'),
    typesTest: simples(tables.get('TabTypesTest'), 'Type de test'),
  };

  const schemas = {} as ClasseurV2['schemas'];
  const premiereLigneLibre = {} as ClasseurV2['premiereLigneLibre'];
  const lignesPar: Record<NomTableV2, number[]> = {
    TabStock: lots.map((x) => x.ligne),
    TabMouvements: mouvements.map((x) => x.ligne),
    TabTests: tests.map((x) => x.ligne),
  };
  for (const nom of TABLES_DONNEES) {
    const schema = table(nom).schema;
    schemas[nom] = schema;
    const libre = Math.max(schema.premiereLigne - 1, ...lignesPar[nom]) + 1;
    premiereLigneLibre[nom] = libre > schema.derniereLigne ? null : libre;
  }

  // Hors de `listes` et sans `verifierListe` : un attribut absent ou abîmé ne bloque jamais (D-01, D-02).
  const attributsEspeces = projeterAttributs(table('TabEspeces').lignes, erreurs, formules);

  return { lots, mouvements, tests, listes, attributsEspeces, schemas, premiereLigneLibre };
}
