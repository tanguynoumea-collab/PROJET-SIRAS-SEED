import { describe, expect, it } from 'vitest';
import { classeurV1Synthetique } from '../../../tests/migration/fabrique';
import type { Lot } from '../modele/types';
import {
  ajustementReprise,
  attribuerIdentifiants,
  categoriserMasse,
  masseTrieeV2,
  restantV1,
  transformerLot,
  type ContexteLot,
} from './lots';
import { ErreurMigration, lire } from './types';

const base = classeurV1Synthetique();
const parLigne = (n: number): Lot => base.lots.find((l) => l.ligne === n)!;
const CONTEXTE: ContexteLot = {
  lieuxStockage: ['Chambre test'],
  lieuxDecides: new Map(),
  resoudreNumero: (n) => (n === '260101' ? 'GTA-260101' : null),
};
const tl = (n: number, ctx: Partial<ContexteLot> = {}) =>
  transformerLot(parLigne(n), `ID-${n}`, { ...CONTEXTE, ...ctx });
const cat = (r: ReturnType<typeof tl>) => r.anomalies.map((a) => a.categorie);
const s = (r: ReturnType<typeof tl>, cle: string) => lire(r.stock, 'TabStock', cle);

describe('masses', () => {
  it('catégories', () => {
    expect(categoriserMasse(0, 120)).toBe('zero_avec_origine');
    expect(categoriserMasse(40, 120)).toBe('entame');
    expect(categoriserMasse(130, 120)).toBe('origine_inferieure');
    expect(categoriserMasse(120, 120)).toBe('origine_egale');
    expect(categoriserMasse(50, null)).toBe('sans_origine');
    expect(categoriserMasse(0, null)).toBe('zero_sans_origine');
    expect(categoriserMasse(null, 5)).toBe('vide');
    expect(categoriserMasse(-3, 5)).toBe('negative');
  });
  it('masse triée v2', () => {
    expect(masseTrieeV2('zero_avec_origine', 0, 120, false)).toBe(120);
    expect(masseTrieeV2('entame', 40, 120, false)).toBe(120);
    expect(masseTrieeV2('origine_inferieure', 130, 120, false)).toBe(130);
    expect(masseTrieeV2('origine_egale', 120, 120, false)).toBe(120);
    expect(masseTrieeV2('sans_origine', 50, null, false)).toBe(50);
    expect(masseTrieeV2('negative', -3, null, false)).toBe(-3);
    expect(masseTrieeV2('vide', null, 80, false)).toBe(80);
    expect(masseTrieeV2('vide', null, null, false)).toBeNull();
    expect(masseTrieeV2('zero_sans_origine', 0, null, true)).toBe(0);
    expect(masseTrieeV2('zero_sans_origine', 0, null, false)).toBeNull();
  });
  it('ajustement de reprise', () => {
    expect(ajustementReprise(0, 120)).toBe(120);
    expect(ajustementReprise(40, 120)).toBe(80);
    expect(ajustementReprise(130, 130)).toBeNull();
    expect(ajustementReprise(null, 120)).toBeNull();
    expect(ajustementReprise(40, null)).toBeNull();
    expect(ajustementReprise(0.1, 0.3)).toBe(0.2);
  });
  it('restant v1', () => {
    expect(restantV1(40, [{ poidsFourniG: 10 }, { poidsFourniG: null }])).toBe(30);
    expect(restantV1(null, [{ poidsFourniG: 1 }])).toBeNull();
  });
});

describe('attribuerIdentifiants', () => {
  const lots = base.lots;
  const sans = { identifiants: [] };
  it('code, numéro, doublons -B', () => {
    const { identifiants, anomalies } = attribuerIdentifiants(lots, base.listes, sans);
    expect(identifiants[0]).toBe('GTA-260101');
    expect(identifiants[1]).toBe('GTA-260102');
    expect(identifiants[2]).toBe('GTA-260102-B');
    const dbl = anomalies.filter((a) => a.categorie === 'identifiant_doublon');
    expect(dbl).toHaveLength(2);
    expect(dbl.every((a) => !a.tranchee)).toBe(true);
    expect(new Set(identifiants.map((i) => i.toLowerCase())).size).toBe(identifiants.length);
  });
  it('décision : remplace le suffixe et tranche', () => {
    const { identifiants, anomalies } = attribuerIdentifiants(lots, base.listes, {
      identifiants: [{ ligneV1: 4, numeroLot: '260102', identifiant: 'GTA-260102-X' }],
    });
    expect(identifiants[2]).toBe('GTA-260102-X');
    expect(identifiants[1]).toBe('GTA-260102');
    const dbl = anomalies.filter((a) => a.categorie === 'identifiant_doublon');
    expect(dbl.every((a) => a.tranchee)).toBe(true);
  });
  it('espèce hors liste, numéro corrigé et hors format, code absent', () => {
    const { identifiants, anomalies } = attribuerIdentifiants(lots, base.listes, sans);
    const i = (n: number) => identifiants[lots.findIndex((l) => l.ligne === n)];
    expect(i(18)).toBe('INCONNU-XYZ');
    expect(i(17)).toBe('GTB-250101-bis');
    const cats = (n: number) => anomalies.filter((a) => a.ligneV1 === n).map((a) => a.categorie);
    expect(cats(18)).toEqual(
      expect.arrayContaining(['espece_hors_liste', 'code_espece_absent', 'numero_hors_format']),
    );
    expect(cats(17)).toContain('identifiant_corrige');
    expect(cats(19)).toContain('code_espece_absent');
    expect(cats(19)).not.toContain('espece_hors_liste');
  });
  it('décision dont la ligne ne porte pas le numéro : erreur', () => {
    expect(() =>
      attribuerIdentifiants(lots, base.listes, {
        identifiants: [{ ligneV1: 4, numeroLot: '999999', identifiant: 'GTA-X' }],
      }),
    ).toThrow(ErreurMigration);
    try {
      attribuerIdentifiants(lots, base.listes, {
        identifiants: [{ ligneV1: 4, numeroLot: '999999', identifiant: 'GTA-X' }],
      });
    } catch (e) {
      expect((e as ErreurMigration).code).toBe('decision_inapplicable');
    }
  });
});

describe('transformerLot', () => {
  it('masse d’origine, sacs, remarque réduite, ajustement, reprise intacte', () => {
    const r = tl(2);
    expect(s(r, 'masseTriee')).toBe(120);
    expect(s(r, 'nombreSacs')).toBe(3);
    expect(s(r, 'remarques')).toBe('belle récolte');
    expect(r.suivi.ajustementG).toBe(120);
    expect(s(r, 'commune')).toBe('Commune Test 1');
    expect(s(r, 'site')).toBe('Site Test A');
    expect(s(r, 'client')).toBe('Client Test X');
    expect(s(r, 'secondClient')).toBe('Programme Test Y');
    expect(lire(r.reprise, 'TabRepriseV1', 'remarqueOriginale')).toBe(parLigne(2).remarques);
    expect(lire(r.reprise, 'TabRepriseV1', 'lieuCollecteV1')).toBe('Commune Test 1 (Site Test A)');
    expect(lire(r.reprise, 'TabRepriseV1', 'clientV1')).toBe('Client Test X/Programme Test Y');
    expect(lire(r.reprise, 'TabRepriseV1', 'ligneV1')).toBe(2);
  });
  it('clôtures', () => {
    const e = tl(7);
    expect(s(e, 'masseTriee')).toBe(0);
    expect(s(e, 'cloture')).toBe('Épuisé (historique)');
    const el = tl(12);
    expect(s(el, 'cloture')).toBe('Éliminé');
    expect(s(el, 'motifCloture')).toBe('Graines parasitées');
    expect(s(tl(13), 'fusionneDans')).toBe('GTA-260101');
    expect(s(tl(13), 'cloture')).toBe('Fusionné');
    const inconnu = tl(14);
    expect(s(inconnu, 'fusionneDans')).toBeNull();
    expect(cat(inconnu)).toContain('fusion_destination_inconnue');
    const multi = tl(15);
    expect(s(multi, 'cloture')).toBe('Introuvable');
    expect(cat(multi)).toContain('clotures_multiples');
  });
  it('alerte gardée dans les remarques', () => {
    const r = tl(16);
    expect(cat(r)).toContain('alerte_remarque');
    expect(s(r, 'remarques')).toContain('ATTENTION');
  });
  it('lieu de stockage et ancien numéro', () => {
    const r = tl(20);
    expect(s(r, 'lieuStockage')).toBe('Chambre test');
    expect(s(r, 'ancienNumero')).toBe('AB-12');
    expect(s(r, 'remarques')).toBe('ok');
  });
  it('zéro sans origine : masse inconnue et a trier', () => {
    const r = tl(8);
    expect(s(r, 'masseTriee')).toBeNull();
    expect(cat(r)).toEqual(
      expect.arrayContaining(['masse_zero_sans_origine', 'a_trier_historique']),
    );
    expect(r.suivi.raisonsEcart).toContain('masse_zero_sans_origine');
  });
  it('vide : origine reprise ou masse inconnue', () => {
    const r = tl(9);
    expect(s(r, 'masseTriee')).toBe(80);
    expect(r.suivi.raisonsEcart).toContain('masse_reprise_remarque');
    expect(cat(tl(10))).toContain('masse_inconnue');
  });
  it('décision de masse', () => {
    const r = tl(8, { decisionMasse: { masseTrieeG: 50, cloture: null, motif: null } });
    expect(s(r, 'masseTriee')).toBe(50);
    expect(r.suivi.ajustementG).toBe(50);
    expect(r.suivi.raisonsEcart).toEqual(['decision_masse']);
    const intro = tl(8, {
      decisionMasse: { masseTrieeG: null, cloture: 'Introuvable', motif: null },
    });
    expect(s(intro, 'masseTriee')).toBeNull();
    expect(s(intro, 'cloture')).toBe('Introuvable');
  });
  it('masse inférieure et négative signalées, valeur gardée', () => {
    expect(s(tl(4), 'masseTriee')).toBe(130);
    expect(cat(tl(4))).toContain('masse_origine_inferieure');
    expect(s(tl(11), 'masseTriee')).toBe(-3);
    expect(cat(tl(11))).toContain('masse_negative');
  });
});
