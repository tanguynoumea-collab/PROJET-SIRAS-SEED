import { describe, expect, it } from 'vitest';
import type { RapportControle } from './controle';
import {
  EXPLICATIONS_ANOMALIES_V2,
  LIBELLES_ANOMALIES_V2,
  anomaliesV2Csv,
  anomaliesV2Markdown,
  ecartsCsv,
  rapportControleMarkdown,
} from './rapports';
import { ORDRE_ANOMALIES_V2, type AnomalieV2 } from './types';

const rapport: RapportControle = {
  comptes: {
    lotsV1: 2,
    lotsV2: 2,
    lotsPlan: 2,
    sortiesV1: 1,
    mouvementsV2: 2,
    mouvementsAttendus: 2,
    testsV2: 0,
    preformatees: { TabStock: 5000 },
  },
  masses: { trieeV1Totale: 10, trieeV2Totale: 20, difference: 10, expliquee: 10, residu: 0 },
  parite: [],
  ecartsPlan: [],
  ecartsLots: [
    {
      identifiant: 'AB-260101',
      ligneV1: 2,
      numeroLot: '260101',
      espece: 'Genre; test',
      restantV1: 0,
      restantV2: 5,
      raisons: ['decision_masse'],
      explique: true,
    },
  ],
  parEspece: [{ espece: 'Genre; test', restantV1: 0, restantV2: 5, ecart: 5, lotsEnEcart: 1 }],
  categories: [
    {
      categorie: 'entame',
      lots: 1,
      ajustements: 1,
      sommeAjustementsG: 3,
      action: 'masse = origine',
    },
  ],
  erreursCache: [],
  verdict: { ok: true, motifs: [] },
};

const anomalie = (extra: Partial<AnomalieV2>): AnomalieV2 => ({
  categorie: 'sortie_orpheline',
  feuilleV1: 'Sorties',
  ligneV1: 7,
  identifiant: null,
  numeroLot: '999999',
  valeurEnCause: '999999',
  detail: 'Aucun lot ; "cité"',
  tranchee: false,
  ...extra,
});

describe('rapportControleMarkdown', () => {
  const md = rapportControleMarkdown(rapport, {
    source: 'base_v1.xlsx',
    condensatPlan: 'abc',
    empreinteContenu: 'def',
    genereLe: '08/12/2026',
  });
  it('contient les sections attendues et le verdict', () => {
    for (const titre of [
      '## Comptes',
      '## Masse triée totale',
      '## Parité avec Excel',
      '## Écarts de restant par lot',
      '## Restant par espèce',
      '## Catégories de l’audit',
      'VERDICT : POSITIF',
    ]) {
      expect(md).toContain(titre);
    }
  });
  it('ne contient aucun chemin absolu', () => {
    expect(md).not.toMatch(/[A-Z]:\\/);
    expect(md).toContain('Source : base_v1.xlsx');
  });
});

describe('ecartsCsv', () => {
  it('commence par le BOM et protège les champs à point-virgule', () => {
    const csv = ecartsCsv(rapport);
    expect(csv.startsWith('﻿type;identifiant')).toBe(true);
    expect(csv).toContain('"Genre; test"');
  });
});

describe('anomalies v2', () => {
  it('csv : BOM, en-tête exact, guillemets doublés', () => {
    const csv = anomaliesV2Csv([anomalie({})]);
    expect(
      csv.startsWith(
        '﻿categorie;feuille_v1;ligne_v1;identifiant;numero_lot;valeur_en_cause;detail;tranchee\r\n',
      ),
    ).toBe(true);
    expect(csv).toContain('"Aucun lot ; ""cité"""');
  });
  it("csv : une remarque « -5 sacs » sort `'-5 sacs`", () => {
    expect(anomaliesV2Csv([anomalie({ detail: '-5 sacs' })])).toContain(";'-5 sacs");
  });
  it('markdown : un compte par catégorie dans l’ordre, une explication chacune', () => {
    const md = anomaliesV2Markdown([anomalie({})], {
      source: 'base_v1.xlsx',
      lots: 2,
      sorties: 1,
      genereLe: '08/12/2026',
      question24: 'en_attente',
    });
    let position = -1;
    for (const c of ORDRE_ANOMALIES_V2) {
      const i = md.indexOf(`## ${LIBELLES_ANOMALIES_V2[c]} (`);
      expect(i, c).toBeGreaterThan(position);
      position = i;
      expect(md).toContain(EXPLICATIONS_ANOMALIES_V2[c]);
    }
    expect(md).toContain('## Sorties orphelines (1)');
  });
});
