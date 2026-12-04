import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEMIN_MINI } from '../../../tests/fixtures/chemins';
import { ajouterLigne } from '../xlsx/ajouterLigne';
import { aFullCalcOnLoad } from '../xlsx/fullCalc';
import { comparerParties } from '../xlsx/integrite';
import { lireClasseur } from '../xlsx/lecture';
import { lireTexte, ouvrirClasseur, regenererClasseur } from '../xlsx/zip';
import {
  empreinteContenu,
  lireSignature,
  nomExport,
  preparerExport,
  signerClasseur,
  validerExportSiras,
} from './signature';

const mini = new Uint8Array(readFileSync(CHEMIN_MINI));
const DATE = '2026-12-04T10:00:00.000Z';

describe('signature des exports', () => {
  it('signe en ne touchant que 3 parties et en en ajoutant 1', async () => {
    const signe = await signerClasseur(mini, DATE);
    const avant = await ouvrirClasseur(mini);
    const apres = await ouvrirClasseur(signe);
    const d = comparerParties(avant, apres);
    expect(d.ajoutees).toEqual(['docProps/custom.xml']);
    expect(d.manquantes).toEqual([]);
    for (const m of d.modifiees) {
      expect(['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml']).toContain(m);
    }
    expect(lireSignature(apres)).toMatchObject({
      app: 'siras-seed',
      format: '1',
      exporteLe: DATE,
    });
    expect(lireSignature(apres)?.empreinte).toMatch(/^[0-9a-f]{64}$/);
    expect(lireSignature(avant)).toBeNull();
  });

  it('signer deux fois ne duplique rien', async () => {
    const deux = await signerClasseur(await signerClasseur(mini, DATE), '2027-01-01T00:00:00.000Z');
    const zip = await ouvrirClasseur(deux);
    const compte = (t: string, re: RegExp): number => (t.match(re) ?? []).length;
    expect(compte(lireTexte(zip, '[Content_Types].xml'), /custom\.xml/g)).toBe(1);
    expect(compte(lireTexte(zip, '_rels/.rels'), /relationships\/custom-properties/g)).toBe(1);
    expect(compte(lireTexte(zip, 'docProps/custom.xml'), /name="SIRAS_APP"/g)).toBe(1);
    expect(lireSignature(zip)?.exporteLe).toBe('2027-01-01T00:00:00.000Z');
  });

  it('valide un export signé', async () => {
    const r = await validerExportSiras(await signerClasseur(mini, DATE));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const classeur = await lireClasseur(mini);
    expect(r.resume.lots).toBe(classeur.lots.length);
    const zip = await ouvrirClasseur(r.octets);
    expect(aFullCalcOnLoad(lireTexte(zip, 'xl/workbook.xml'))).toBe(true);
  });

  it('refuse non signé, illisible, format inconnu, modifié', async () => {
    expect(await validerExportSiras(mini)).toMatchObject({ ok: false, code: 'non_signe' });
    expect(await validerExportSiras(new Uint8Array([1, 2, 3, 4]))).toMatchObject({
      ok: false,
      code: 'pas_un_classeur',
    });
    const signe = await signerClasseur(mini, DATE);
    const zip = await ouvrirClasseur(signe);
    const custom = lireTexte(zip, 'docProps/custom.xml').replace(
      /(SIRAS_FORMAT"><vt:lpwstr>)1/,
      '$12',
    );
    const autre = await regenererClasseur(zip, new Map([['docProps/custom.xml', custom]]));
    expect(await validerExportSiras(autre)).toMatchObject({ ok: false, code: 'format_inconnu' });
    const ajoute = await ajouterLigne(signe, 'TabStock', {
      'Numéro de lot': { type: 'texte', valeur: '269999' },
    });
    const r = await validerExportSiras(ajoute.bytes);
    expect(r).toMatchObject({ ok: false, code: 'modifie' });
    if (!r.ok) expect(r.message).toContain('modifié');
  });

  it("l'empreinte est stable et insensible au bruit flottant", async () => {
    const c = await lireClasseur(mini);
    expect(await empreinteContenu(c)).toBe(await empreinteContenu(await lireClasseur(mini)));
    const l = c.lots[0];
    if (l === undefined) throw new Error('mini sans lot');
    const a = { ...c, lots: [{ ...l, masseBruteG: 0.1 + 0.2 }] };
    const b = { ...c, lots: [{ ...l, masseBruteG: 0.3 }] };
    expect(await empreinteContenu(a)).toBe(await empreinteContenu(b));
  });

  it("nomme l'export avec la date locale", () => {
    expect(nomExport(new Date(2026, 11, 4, 23, 30))).toBe('Stock_graines_2026-12-04.xlsx');
  });

  it("prépare l'export : signé, fullCalc posé, valide", async () => {
    const r = await preparerExport(mini, new Date(2026, 11, 4, 23, 30));
    expect(r.nom).toBe('Stock_graines_2026-12-04.xlsx');
    const zip = await ouvrirClasseur(r.octets);
    expect(aFullCalcOnLoad(lireTexte(zip, 'xl/workbook.xml'))).toBe(true);
    expect((await validerExportSiras(r.octets)).ok).toBe(true);
  });
});
