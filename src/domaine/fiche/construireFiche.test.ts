import { describe, expect, it } from 'vitest';
import type { Anomalie } from '../anomalies/detecterAnomalies';
import { dateUtcVersSerie } from '../dates/serie';
import type { Classeur, Lot, Sortie } from '../modele/types';
import { remarqueRectification } from '../sorties/rectification';
import { indexerLots } from '../recherche/indexer';
import { anomaliesParLigne, construireFiche, formaterDate } from './construireFiche';

const d = (a: number, m: number, j: number): number =>
  dateUtcVersSerie(new Date(Date.UTC(a, m - 1, j)));

function lot(ligne: number, numeroLot: string, extra: Partial<Lot> = {}): Lot {
  return {
    ligne,
    numeroLot,
    espece: 'Agathis lanceolata',
    dateReception: d(2026, 3, 2),
    lieuCollecte: 'Yaté',
    client: null,
    collecteur: null,
    masseBruteG: null,
    masseTrieeG: 1278,
    dateComptage: null,
    grainesParGramme: null,
    dateGermination: null,
    tauxGermination: null,
    remarques: null,
    ...extra,
  };
}

const sortie = (ligne: number, numeroLot: string, poids: number, date: number | null): Sortie => ({
  ligne,
  numeroLot,
  dateSortie: date,
  poidsFourniG: poids,
  destination: 'Client A',
  remarques: null,
});

const classeur: Classeur = {
  listes: {
    especes: [{ nomLatin: 'Agathis lanceolata', code: 'AGLA' }],
    sites: [],
    clients: [],
    collecteurs: [],
    lieuxStockage: [],
    destinations: [],
  },
  lots: [
    lot(2, '260901', { grainesParGramme: 10, dateComptage: d(2026, 4, 1), tauxGermination: 0.85 }),
    lot(3, '260902', { masseTrieeG: 0, remarques: 'Masse triée d’origine : 235,88 g' }),
    lot(4, '260903', { masseTrieeG: 0 }),
    lot(5, '260904', { masseTrieeG: null }),
    lot(6, '260905', { masseTrieeG: 0, remarques: 'Éliminé' }),
    lot(7, '260906', { masseTrieeG: 100 }),
    lot(8, '260907'),
    lot(9, '260907', { masseTrieeG: 500 }),
  ],
  sorties: [
    sortie(2, '260901', 50, d(2026, 6, 1)),
    sortie(3, '260901', 100, d(2026, 5, 1)),
    sortie(4, '260906', 150, null),
    sortie(5, '260907', 10, d(2026, 5, 1)),
  ],
  schemas: {} as Classeur['schemas'],
  premiereLigneLibre: { stock: null, sorties: null },
};

const index = indexerLots(classeur);
const anomalies = anomaliesParLigne([
  {
    categorie: 'client_casse',
    ligneExcel: 2,
    numeroLot: '260901',
    espece: null,
    dateReception: null,
    valeurEnCause: 'x',
    detail: 'd2',
  },
  {
    categorie: 'doublon',
    ligneExcel: 2,
    numeroLot: '260901',
    espece: null,
    dateReception: null,
    valeurEnCause: 'x',
    detail: 'd1',
  },
] as Anomalie[]);
const fiche = (l: number) => construireFiche(classeur, index, l, anomalies);

describe('construireFiche', () => {
  it('ligne inexistante = null', () => expect(fiche(99)).toBeNull());

  it('lot connu : restant, sorties triées, qualité, contrôles ordonnés, étiquette', () => {
    const f = fiche(2)!;
    expect(f.libelleStock).toBe('1 128 g');
    expect(f.totalSortiG).toBe(150);
    expect(f.sorties.map((s) => s.date)).toEqual(['01/05/2026', '01/06/2026']);
    expect(f.grainesDisponibles).toBe(11280);
    expect(f.qualite.tauxGerminationPct).toBe(85);
    expect(f.qualite.jamaisCompte).toBe(false);
    expect(f.controles.map((c) => c.categorie)).toEqual(['doublon', 'client_casse']);
    expect(f.etiquette).toMatchObject({
      code: 'AGLA',
      numeroGroupe: '26 09 01',
      masseTriee: '1 278 g',
      dateReception: '02/03/2026',
    });
    expect(f.numeroEnDouble).toBeNull();
  });

  it('motifs de stock', () => {
    expect(fiche(3)!.motifStock).toBe(
      'Masse triée d’origine 235,88 g notée en remarque, stock non suivi.',
    );
    expect(fiche(4)!.motifStock).toBe('Masse triée à 0 sans remarque, stock non suivi.');
    expect(fiche(5)!.motifStock).toBe('Masse triée non renseignée.');
    expect(fiche(5)!.etiquette.masseTriee).toBeNull();
    expect(fiche(6)!.motifStock).toBe('Éliminé.');
    expect(fiche(2)!.motifStock).toBeNull();
  });

  it('restant négatif : à vérifier', () => {
    const f = fiche(7)!;
    expect(f.aVerifierNegatif).toBe(true);
    expect(f.motifStock).toBe('À vérifier : sorties supérieures à la masse triée.');
    expect(f.sorties[0]?.date).toBeNull();
  });

  it('taux et date de comptage absents', () => {
    const f = fiche(3)!;
    expect(f.qualite.tauxGerminationPct).toBeNull();
    expect(f.qualite.jamaisCompte).toBe(true);
  });

  it('numéro en double : sorties du numéro, aucune attribution', () => {
    expect(fiche(8)!.numeroEnDouble).toEqual({ nombre: 2 });
    expect(fiche(9)!.sorties).toHaveLength(1);
    expect(fiche(8)!.sorties).toHaveLength(1);
  });

  it('formaterDate', () => {
    expect(formaterDate(null)).toBeNull();
    expect(formaterDate(d(2026, 12, 4))).toBe('04/12/2026');
  });

  it("porte l'état d'annulation de chaque sortie", () => {
    const l = lot(2, '260950', { masseTrieeG: 500 });
    const c: Classeur = {
      ...classeur,
      lots: [l],
      sorties: [
        sortie(2, '260950', 50, d(2026, 6, 1)),
        {
          ...sortie(3, '260950', -50, d(2026, 6, 2)),
          remarques: remarqueRectification(d(2026, 6, 1)),
        },
        sortie(4, '260950', 20, d(2026, 6, 3)),
        { ...sortie(5, '260950', -5, d(2026, 6, 4)), remarques: 'Rectification' },
      ],
    };
    const f = construireFiche(c, indexerLots(c), 2, new Map());
    const etat = (ligne: number) => f?.sorties.find((s) => s.ligne === ligne)?.etat;
    expect(etat(2)).toBe('annulee');
    expect(etat(3)).toBe('rectification');
    expect(etat(4)).toBe('annulable');
    expect(etat(5)).toBe('non_annulable');
  });
});
