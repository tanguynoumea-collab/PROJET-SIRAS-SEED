import { describe, expect, it } from 'vitest';
import { classeurV1Vide } from './classeurV1Vide';
import { schemaLotV2, schemaMouvementV2 } from './schemasV2';

const lotComplet = {
  ligne: 2,
  identifiant: 'TST-260101',
  numeroLot: '260101',
  espece: 'Espèce fictive',
  dateReception: 46000,
  commune: 'Commune fictive',
  site: 'Site fictif',
  client: 'Client fictif',
  secondClient: null,
  collecteur: 'Équipe fictive',
  masseBruteG: 120.5,
  masseTrieeG: 100,
  dateTri: 46005,
  nombreSacs: 2,
  lieuStockage: 'Chambre froide',
  ancienNumero: null,
  cloture: null,
  motifCloture: null,
  fusionneDans: null,
  dateCloture: null,
  clotureAnnulee: null,
  remarques: null,
};

describe('schémas du format 2', () => {
  it('accepte un lot complet et refuse un nombre en texte dans masseBruteG', () => {
    expect(schemaLotV2.safeParse(lotComplet).success).toBe(true);
    expect(schemaLotV2.safeParse({ ...lotComplet, masseBruteG: '120' }).success).toBe(false);
  });

  it('accepte un mouvement sans identifiant (sortie historique non rattachée)', () => {
    const m = {
      ligne: 2,
      identifiant: null,
      date: 46010,
      typeMouvement: 'Sortie',
      porteSur: 'trié',
      masseG: 5,
      destination: null,
      remarques: null,
      numeroLotV1: '260101',
    };
    expect(schemaMouvementV2.safeParse(m).success).toBe(true);
  });

  it('classeurV1Vide rend un classeur sans ligne et sans ligne libre', () => {
    const c = classeurV1Vide();
    expect(c.lots).toEqual([]);
    expect(c.sorties).toEqual([]);
    expect(c.premiereLigneLibre).toEqual({ stock: null, sorties: null });
  });
});
