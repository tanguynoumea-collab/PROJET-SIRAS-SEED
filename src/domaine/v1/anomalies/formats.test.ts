import { describe, expect, it } from 'vitest';
import { dateUtcVersSerie } from '../../dates/serie';
import type { Anomalie } from './detecterAnomalies';
import { versCsv, versMarkdown } from './formats';

const a = (p: Partial<Anomalie> = {}): Anomalie => ({
  categorie: 'doublon',
  ligneExcel: 12,
  numeroLot: '250101',
  espece: 'Acacia; "sp."',
  dateReception: dateUtcVersSerie(new Date(Date.UTC(2025, 0, 2))),
  valeurEnCause: 'x',
  detail: 'ligne 1\nligne 2',
  ...p,
});

describe('versCsv', () => {
  it('commence par le BOM, l’en-tête et utilise le point-virgule', () => {
    const csv = versCsv([a()]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1).split('\r\n')[0]).toBe(
      'categorie;ligne_excel;numero_lot;espece;date_reception;valeur_en_cause;detail',
    );
  });
  it('protège les champs spéciaux et formate la date JJ/MM/AAAA', () => {
    const l = versCsv([a()]).slice(1).split('\r\n');
    expect(l[1]).toContain('"Acacia; ""sp."""');
    expect(l[1]).toContain(';02/01/2025;');
    expect(l[1]).toContain('"ligne 1\nligne 2"');
  });
  it("une remarque « -5 sacs » sort `'-5 sacs`", () => {
    expect(versCsv([a({ detail: '-5 sacs' })])).toContain(";'-5 sacs");
  });
  it('laisse la date vide si absente', () => {
    expect(versCsv([a({ dateReception: null })])).toContain(';;x;');
  });
});

describe('versMarkdown', () => {
  it('contient les comptes et la phrase de non-correction', () => {
    const md = versMarkdown([a(), a({ categorie: 'masse_triee_zero' })], {
      source: 'x.xlsx',
      genereLe: '04/12/2026',
      nbLots: 2,
      nbSorties: 0,
    });
    expect(md).toContain('| Numéro de lot en double | 1 |');
    expect(md).toContain('| Masse triée à 0 | 1 |');
    expect(md).toContain(
      "Aucune donnée n'a été corrigée : chaque ligne est à trancher par l'utilisatrice.",
    );
  });
});
