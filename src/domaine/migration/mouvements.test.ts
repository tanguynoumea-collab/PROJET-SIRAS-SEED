import { describe, expect, it } from 'vitest';
import { classeurV1Synthetique } from '../../../tests/migration/fabrique';
import type { Lot } from '../modele/types';
import { testsDuLot } from './essais';
import { lireRemarque } from './remarques';
import { cleNumero, ligneAjustementReprise, rattacherSorties, typerSortie } from './mouvements';
import { ErreurMigration, lire } from './types';

const classeur = classeurV1Synthetique();
const lots = [
  { numeroLot: '260101', identifiant: 'GTA-260101' },
  { numeroLot: '260103', identifiant: 'GTA-260103' },
  { numeroLot: '260117', identifiant: 'GTA-260117' },
  { numeroLot: '260117', identifiant: 'GTB-260117' },
];
const m = (l: Record<string, unknown>, cle: string) => lire(l as never, 'TabMouvements', cle);

describe('cleNumero', () => {
  it('sans casse, sans rognage', () => {
    expect(cleNumero('250101BIS')).toBe(cleNumero('250101bis'));
    expect(cleNumero(' 1')).not.toBe(cleNumero('1'));
  });
});

describe('typerSortie', () => {
  it.each([
    ['Vente marché test', 'vente'],
    ['vendu à un particulier', 'vente'],
    ['Semis pépinière test', 'semis pépinière'],
    ['Pépinière', 'semis pépinière'],
    ['Correction de stock', "ajustement d'inventaire"],
    ['Ajustement inventaire', "ajustement d'inventaire"],
    ['Correction vente', "ajustement d'inventaire"],
    ['Chantier test 1', 'sortie chantier'],
    [null, 'sortie chantier'],
    ['achat semences', 'sortie chantier'],
  ])('%s', (dest, attendu) => {
    expect(typerSortie(dest)).toBe(attendu);
  });
});

describe('rattacherSorties', () => {
  const sans = { sorties: [] };
  it('lot unique, orpheline, ambiguë, rectification', () => {
    const r = rattacherSorties(classeur.sorties, lots, sans);
    expect(r.lignes).toHaveLength(classeur.sorties.length);
    const par = (ligne: number) => r.suivi.findIndex((s) => s.ligneV1 === ligne);
    expect(r.suivi[par(2)]).toMatchObject({
      identifiant: 'GTA-260101',
      type: 'vente',
      regle: 'libelle',
    });
    expect(r.suivi[par(6)]!.identifiant).toBeNull();
    expect(r.suivi[par(7)]!.identifiant).toBeNull();
    const cats = r.anomalies.map((a) => [a.categorie, a.feuilleV1, a.ligneV1]);
    expect(cats).toContainEqual(['sortie_orpheline', 'Sorties', 6]);
    expect(cats).toContainEqual(['sortie_ambigue', 'Sorties', 7]);
    const rect = r.lignes[par(8)]!;
    expect(m(rect, 'masse')).toBe(-5);
    expect(m(rect, 'porteSur')).toBe('trié');
    expect(m(rect, 'remarques')).toBe('Annule la sortie du 01/02/2026');
    expect(m(rect, 'numeroLotV1')).toBe('260101');
    expect(m(rect, 'destination')).toBe('Chantier test 1');
  });
  it('décisions : rattachement et type', () => {
    const r = rattacherSorties(classeur.sorties, lots, {
      sorties: [
        { ligneV1: 7, numeroLot: '260117', identifiant: 'GTB-260117', type: 'vente' as const },
        { ligneV1: 2, numeroLot: '260101', type: 'semis pépinière' as const },
      ],
    });
    const s7 = r.suivi.find((s) => s.ligneV1 === 7)!;
    expect(s7).toMatchObject({ identifiant: 'GTB-260117', type: 'vente', regle: 'decision' });
    expect(r.anomalies.find((a) => a.ligneV1 === 7)!.tranchee).toBe(true);
    expect(r.suivi.find((s) => s.ligneV1 === 2)).toMatchObject({
      type: 'semis pépinière',
      regle: 'decision',
    });
  });
  it('décision inapplicable', () => {
    expect(() =>
      rattacherSorties(classeur.sorties, lots, { sorties: [{ ligneV1: 7, numeroLot: '000000' }] }),
    ).toThrow(ErreurMigration);
    expect(() =>
      rattacherSorties(classeur.sorties, lots, {
        sorties: [{ ligneV1: 6, numeroLot: '999000', identifiant: 'ZZZ-1' }],
      }),
    ).toThrow(ErreurMigration);
  });
});

describe('ligneAjustementReprise', () => {
  it('ajustement daté, libellé reprise historique', () => {
    const l = ligneAjustementReprise('GTA-260101', '260101', 120, 46310);
    expect(m(l, 'typeMouvement')).toBe("ajustement d'inventaire");
    expect(m(l, 'porteSur')).toBe('trié');
    expect(m(l, 'masse')).toBe(120);
    expect(m(l, 'date')).toBe(46310);
    expect(m(l, 'destination')).toBeNull();
    expect(m(l, 'remarques')).toBe('reprise historique');
    expect(m(l, 'numeroLotV1')).toBe('260101');
  });
});

describe('testsDuLot', () => {
  const lot = (extra: Partial<Lot>): Lot => ({
    ...classeur.lots[0]!,
    remarques: null,
    dateComptage: null,
    grainesParGramme: null,
    dateGermination: null,
    tauxGermination: null,
    ...extra,
  });
  const t = (l: Lot, remarque: string | null = null) =>
    testsDuLot(l, 'ID', lireRemarque(remarque, { lieuxStockage: [] }).fragments);
  const v = (l: Record<string, unknown>, cle: string) => lire(l as never, 'TabTests', cle);

  it('comptage des colonnes v1', () => {
    const r = t(lot({ dateComptage: 46000, grainesParGramme: 12 }));
    expect(r.lignes).toHaveLength(1);
    expect(v(r.lignes[0]!, 'type')).toBe('comptage');
    expect(v(r.lignes[0]!, 'source')).toBe('colonnes v1');
    expect(v(r.lignes[0]!, 'grainesParGramme')).toBe(12);
  });
  it('germination à 0 % gardée', () => {
    const r = t(lot({ dateGermination: 46010, tauxGermination: 0 }));
    expect(v(r.lignes[0]!, 'tauxGermination')).toBe(0);
    expect(v(r.lignes[0]!, 'date')).toBe(46010);
  });
  it('comptage sans date : ligne et anomalie', () => {
    const r = t(lot({ grainesParGramme: 12 }));
    expect(v(r.lignes[0]!, 'date')).toBeNull();
    expect(r.anomalies.map((a) => a.categorie)).toEqual(['test_sans_date']);
  });
  it('remarques après les colonnes, dans l’ordre des positions', () => {
    const r = t(
      lot({ dateComptage: 46000, grainesParGramme: 12 }),
      'Comptage du 05/02/2026 : 14 graines/g ; Test de germination du 10/03/2026 : 85 %',
    );
    expect(r.lignes.map((l) => [v(l, 'type'), v(l, 'source')])).toEqual([
      ['comptage', 'colonnes v1'],
      ['comptage', 'remarque v1'],
      ['germination', 'remarque v1'],
    ]);
    expect(v(r.lignes[2]!, 'tauxGermination')).toBe(0.85);
  });
  it('aucune valeur : aucune ligne', () => {
    expect(t(lot({})).lignes).toHaveLength(0);
  });
});
