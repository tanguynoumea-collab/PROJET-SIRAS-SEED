// L'export après modification d'une espèce (D-12) : l'empreinte principale, seule lue par la v0.2.0,
// ne bouge pas ; l'empreinte des espèces suit les nouvelles valeurs ; le fichier s'importe de nouveau.
import { beforeAll, describe, expect, it } from 'vitest';
import { baseSyntheseV2 } from '../../../tests/fixtures/baseSyntheseV2';
import type { CleAttribut } from '../especes/attributs';
import type { ChampModifie, ModificationEspece } from '../especes/modification';
import type { AttributsEspece, ClasseurV2 } from '../modele/typesV2';
import { lireClasseurV2 } from '../xlsx/lectureV2';
import { modifierEspece } from '../xlsx/modifierEspece';
import { lireTexte, ouvrirClasseur, regenererClasseur } from '../xlsx/zip';
import {
  empreinteEspeces,
  lireSignature,
  preparerExport,
  validerExportSiras,
  type Signature,
} from './signature';

const DATE = new Date(2026, 11, 4, 10, 0);
const CUSTOM = 'docProps/custom.xml';
const NOMS = [
  'SIRAS_APP',
  'SIRAS_FORMAT',
  'SIRAS_EXPORTE_LE',
  'SIRAS_EMPREINTE',
  'SIRAS_EMPREINTE_ESPECES',
];

function especeDe(c: ClasseurV2, nom: string): AttributsEspece {
  const e = c.attributsEspeces.find((a) => a.espece === nom);
  if (e === undefined) throw new Error(`Espèce absente de la base fictive : ${nom}.`);
  return e;
}

/** Modifie une espèce, « avant » lu dans les octets reçus. */
async function modifier(
  octets: Uint8Array,
  nom: string,
  apres: Partial<Record<CleAttribut, ChampModifie['apres']>>,
): Promise<Uint8Array> {
  const e = especeDe(await lireClasseurV2(octets), nom);
  const champs: Partial<Record<CleAttribut, ChampModifie>> = {};
  for (const [cle, v] of Object.entries(apres) as [CleAttribut, ChampModifie['apres']][]) {
    champs[cle] = { avant: e[cle], apres: v };
  }
  const m: ModificationEspece = { ligne: e.ligne, code: e.code, espece: e.espece, champs };
  return (await modifierEspece(octets, m)).bytes;
}

async function signatureDe(octets: Uint8Array): Promise<Signature> {
  const s = lireSignature(await ouvrirClasseur(octets));
  if (s === null) throw new Error('Signature absente.');
  return s;
}

let a: Uint8Array;
let b: Uint8Array;

beforeAll(async () => {
  const base = await baseSyntheseV2();
  a = (await preparerExport(base, DATE)).octets;
  // Un attribut renseigné, un corrigé, et une espèce dont les deux seuls attributs sont vidés.
  let modifiee = await modifier(base, 'Genre-test beta', {
    famille: { type: 'texte', valeur: 'Famille inventée' },
  });
  modifiee = await modifier(modifiee, 'Genre-test alpha', {
    seuilMinimal: { type: 'nombre', valeur: 250.5 },
  });
  modifiee = await modifier(modifiee, 'Herba absens', {
    dureeConservation: null,
    seuilMinimal: null,
  });
  b = (await preparerExport(modifiee, DATE)).octets;
}, 120_000);

describe('export après modification d’une espèce (D-12)', () => {
  it('garde l’empreinte principale, lue par la v0.2.0', async () => {
    expect((await signatureDe(b)).empreinte).toBe((await signatureDe(a)).empreinte);
  });

  it('signe les nouvelles valeurs dans l’empreinte des espèces', async () => {
    const avant = (await signatureDe(a)).empreinteEspeces;
    const apres = (await signatureDe(b)).empreinteEspeces;
    expect(apres).not.toBe(avant);
    expect(apres).toBe(await empreinteEspeces(await lireClasseurV2(b)));
  });

  it('s’importe de nouveau, avec les nouvelles valeurs', async () => {
    const temoin = await validerExportSiras(a);
    const r = await validerExportSiras(b);
    expect(temoin).toMatchObject({ ok: true, resume: { especesRenseignees: 5 } });
    expect(r).toMatchObject({ ok: true, resume: { especesRenseignees: 4 } });
    if (!r.ok) return;
    expect(especeDe(r.classeurV2, 'Genre-test beta').famille).toEqual({
      etat: 'renseigne',
      valeur: 'Famille inventée',
    });
    expect(especeDe(r.classeurV2, 'Genre-test alpha').seuilMinimal).toEqual({
      etat: 'renseigne',
      valeur: 250.5,
    });
    const videe = especeDe(r.classeurV2, 'Herba absens');
    expect(videe.dureeConservation).toEqual({ etat: 'non_renseigne' });
    expect(videe.seuilMinimal).toEqual({ etat: 'non_renseigne' });
  });

  it('se modifie et se réexporte une fois signé, sans doubler les propriétés', async () => {
    const modifie = await modifier(b, 'Silva specimen', {
      dureeConservation: { type: 'nombre', valeur: 36 },
    });
    const c = (await preparerExport(modifie, DATE)).octets;

    expect((await validerExportSiras(c)).ok).toBe(true);
    expect((await signatureDe(c)).empreinte).toBe((await signatureDe(a)).empreinte);
    const xml = lireTexte(await ouvrirClasseur(c), CUSTOM);
    for (const nom of NOMS) {
      expect(xml.split(`name="${nom}"`), nom).toHaveLength(2);
    }
  });

  it('est refusé si l’empreinte des espèces d’avant y est remise', async () => {
    const ancienne = (await signatureDe(a)).empreinteEspeces ?? '';
    const nouvelle = (await signatureDe(b)).empreinteEspeces ?? '';
    const zip = await ouvrirClasseur(b);
    const custom = lireTexte(zip, CUSTOM).replace(nouvelle, ancienne);
    const retouche = await regenererClasseur(zip, new Map([[CUSTOM, custom]]));
    expect(await validerExportSiras(retouche)).toMatchObject({ ok: false, code: 'modifie' });
  });
});
