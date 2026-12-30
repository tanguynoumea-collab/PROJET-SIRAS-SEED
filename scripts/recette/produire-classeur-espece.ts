// Fabrique deux classeurs fictifs pour le contrôle dans Excel d'une écriture d'espèce (D-27).
// Usage : npx tsx scripts/recette/produire-classeur-espece.ts "<dossier de sortie hors du dépôt>"
//
// « espece-temoin.xlsx » : la base avant modification. « espece-modifiee.xlsx » : la même après
// modifierEspece. Les deux sont signés à la même date, comme un export de l'app. Si Excel propose une
// réparation, le témoin dit si la faute vient de la fixture ou de l'écriture.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preparerExport } from '../../src/domaine/base/signature';
import { CLES_ATTRIBUTS, type CleAttribut } from '../../src/domaine/especes/attributs';
import type { ChampModifie } from '../../src/domaine/especes/modification';
import { tableV2 } from '../../src/domaine/modele/colonnesV2';
import type { ValeurCellule } from '../../src/domaine/modele/types';
import type { Attribut } from '../../src/domaine/modele/typesV2';
import { comparerParties } from '../../src/domaine/xlsx/integrite';
import { lireClasseurV2 } from '../../src/domaine/xlsx/lectureV2';
import { modifierEspece } from '../../src/domaine/xlsx/modifierEspece';
import { lireSchemasTables } from '../../src/domaine/xlsx/schema';
import { ouvrirClasseur } from '../../src/domaine/xlsx/zip';
import { avecEspeces, type EspeceFictive } from '../../tests/fixtures/attributsV2';
import { baseSyntheseV2 } from '../../tests/fixtures/baseSyntheseV2';

export interface Attendu {
  espece: string;
  cle: CleAttribut;
  /** Référence dans la feuille « Espèces ». */
  cellule: string;
  /** null : cellule vide. */
  ancienne: string | number | null;
  nouvelle: string | number | null;
}

const texte = (valeur: string): ValeurCellule => ({ type: 'texte', valeur });
const nombre = (valeur: number): ValeurCellule => ({ type: 'nombre', valeur });

/** La base fictive n'a aucun nombre vide : ce seuil l'est avant le témoin, pour être « renseigné ». */
const A_LAISSER_VIDE = { espece: 'Genre-test beta', cle: 'seuilMinimal' } as const;

const MODIFICATIONS: readonly {
  espece: string;
  champs: Partial<Record<CleAttribut, ValeurCellule | null>>;
}[] = [
  {
    espece: 'Genre-test beta',
    champs: {
      // Texte renseigné : accents, apostrophe, esperluette et chevrons.
      famille: texte("Famille d'été & <à vérifier>"),
      // Nombre renseigné.
      seuilMinimal: nombre(12.5),
    },
  },
  // Seuil corrigé.
  { espece: 'Genre-test alpha', champs: { seuilMinimal: nombre(250.5) } },
  // Valeur illisible corrigée.
  { espece: 'Silva specimen', champs: { dureeConservation: nombre(24) } },
  // Durée vidée.
  { espece: 'Herba absens', champs: { dureeConservation: null } },
];

const contenu = (a: Attribut<string> | Attribut<number>): string | number | null => {
  if (a.etat === 'renseigne') return a.valeur;
  return a.etat === 'illisible' ? a.texte : null;
};

/** La base de la synthèse, avec la seule case à laisser vide en plus. */
async function baseTemoin(): Promise<Uint8Array> {
  const octets = await baseSyntheseV2();
  const especes: EspeceFictive[] = (await lireClasseurV2(octets)).attributsEspeces.map((e) => {
    const attributs: NonNullable<EspeceFictive['attributs']> = {};
    for (const cle of CLES_ATTRIBUTS) {
      const v = contenu(e[cle]);
      const vide = e.espece === A_LAISSER_VIDE.espece && cle === A_LAISSER_VIDE.cle;
      if (v !== null && !vide) attributs[cle] = v;
    }
    return { code: e.code, espece: e.espece, attributs };
  });
  return avecEspeces(octets, especes);
}

export async function fabriquerClasseurs(): Promise<{
  temoin: Uint8Array;
  modifie: Uint8Array;
  attendus: Attendu[];
  /** Parties que modifierEspece a changées, avant signature. */
  parties: string[];
}> {
  const base = await baseTemoin();
  const schema = lireSchemasTables(await ouvrirClasseur(base)).find((s) => s.nom === 'TabEspeces');
  if (schema === undefined) throw new Error('TabEspeces absent du classeur.');
  const lettre = (cle: CleAttribut): string => {
    const entete = tableV2('TabEspeces').colonnes.find((c) => c.cle === cle)?.entete;
    const colonne = schema.colonnes.find((c) => c.entete === entete);
    if (colonne === undefined) throw new Error(`Colonne absente : ${cle}.`);
    return colonne.lettre;
  };

  const lu = await lireClasseurV2(base);
  const attendus: Attendu[] = [];
  let octets = base;
  for (const { espece, champs } of MODIFICATIONS) {
    const e = lu.attributsEspeces.find((a) => a.espece === espece);
    if (e === undefined) throw new Error(`Espèce absente de la base fictive : ${espece}.`);
    const modifies: Partial<Record<CleAttribut, ChampModifie>> = {};
    for (const [cle, apres] of Object.entries(champs) as [CleAttribut, ValeurCellule | null][]) {
      modifies[cle] = { avant: e[cle], apres };
      attendus.push({
        espece,
        cle,
        cellule: `${lettre(cle)}${e.ligne}`,
        ancienne: contenu(e[cle]),
        nouvelle: apres === null || apres.type === 'date' ? null : apres.valeur,
      });
    }
    octets = (
      await modifierEspece(octets, {
        ligne: e.ligne,
        code: e.code,
        espece: e.espece,
        champs: modifies,
      })
    ).bytes;
  }

  const diff = comparerParties(await ouvrirClasseur(base), await ouvrirClasseur(octets));
  const date = new Date();
  return {
    temoin: (await preparerExport(base, date)).octets,
    modifie: (await preparerExport(octets, date)).octets,
    attendus,
    parties: [...diff.modifiees, ...diff.ajoutees, ...diff.manquantes],
  };
}

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function dansLeDepot(dossier: string): boolean {
  const chemin = relative(RACINE, dossier);
  return !isAbsolute(chemin) && chemin !== '..' && !/^\.\.[\\/]/.test(chemin);
}

const montrer = (v: string | number | null): string => (v === null ? '(vide)' : JSON.stringify(v));

async function principal(argument: string | undefined): Promise<void> {
  if (argument === undefined || argument.trim() === '' || dansLeDepot(resolve(argument))) {
    console.error(
      'Usage : npx tsx scripts/recette/produire-classeur-espece.ts "<dossier de sortie hors du dépôt>"',
    );
    process.exitCode = 1;
    return;
  }
  const dossier = resolve(argument);
  const { temoin, modifie, attendus, parties } = await fabriquerClasseurs();
  mkdirSync(dossier, { recursive: true });
  writeFileSync(resolve(dossier, 'espece-temoin.xlsx'), temoin);
  writeFileSync(resolve(dossier, 'espece-modifiee.xlsx'), modifie);

  console.log(`Classeurs écrits dans ${dossier}`);
  console.log('\nFeuille « Espèces », cellule : ancienne valeur -> nouvelle valeur');
  for (const a of attendus) {
    console.log(
      `  ${a.cellule} (${a.espece}, ${a.cle}) : ${montrer(a.ancienne)} -> ${montrer(a.nouvelle)}`,
    );
  }
  console.log(`\nParties modifiées par modifierEspece : ${parties.join(', ')}`);
}

if (
  process.argv[1] !== undefined &&
  /produire-classeur-espece\.ts$/.test(process.argv[1].replace(/\\/g, '/'))
) {
  principal(process.argv[2]).catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  });
}
