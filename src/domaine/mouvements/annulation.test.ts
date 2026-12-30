import { describe, expect, it } from 'vitest';
import { mouvementV2 } from '../../../tests/fabriques/classeurV2';
import { dateUtcVersSerie } from '../dates/serie';
import {
  construireAnnulation,
  estAnnulation,
  marquerAnnulationsMouvements,
  memeMouvement,
  remarqueAnnulation,
  type MouvementAffiche,
} from './annulation';

const S = dateUtcVersSerie(new Date(Date.UTC(2026, 10, 12)));
const sortie = (ligne: number, extra = {}) =>
  mouvementV2(ligne, {
    identifiant: 'EXA-1',
    date: S,
    masseG: 250,
    destination: 'Chantier X',
    ...extra,
  });

describe('annulation', () => {
  it('états de base', () => {
    const etats = marquerAnnulationsMouvements([
      sortie(2),
      sortie(3, { typeMouvement: "ajustement d'inventaire" }),
      sortie(4, { typeMouvement: 'fusion sortie' }),
      sortie(5, { masseG: -5, remarques: null }),
      sortie(6, { identifiant: null }),
    ]);
    expect(etats.get(2)).toBe('annulable');
    expect(etats.get(3)).toBe('non_annulable');
    expect(etats.get(4)).toBe('non_annulable');
    expect(etats.get(5)).toBe('non_annulable');
    expect(etats.get(6)).toBe('non_annulable');
  });

  it('rectification des deux formes, sans casse, marque la sortie annulée', () => {
    const etats = marquerAnnulationsMouvements([
      sortie(2),
      sortie(3),
      sortie(4, {
        identifiant: 'exa-1',
        masseG: -250,
        remarques: 'Annule le mouvement du 12/11/2026',
      }),
      sortie(5, { masseG: -250, remarques: 'Annule la sortie du 12/11/2026' }),
    ]);
    expect(etats.get(2)).toBe('annulee');
    expect(etats.get(3)).toBe('annulee');
    expect(etats.get(4)).toBe('rectification');
    expect(etats.get(5)).toBe('rectification');
  });

  it('ne marque pas si le Porte sur, la masse ou la date diffèrent', () => {
    const etats = marquerAnnulationsMouvements([
      sortie(2, { porteSur: 'brut' }),
      sortie(3, { date: S + 1 }),
      sortie(4, { masseG: -250, remarques: 'Annule le mouvement du 12/11/2026' }),
    ]);
    expect(etats.get(2)).toBe('annulable');
    expect(etats.get(3)).toBe('annulable');
  });

  it('estAnnulation exige une masse négative', () => {
    expect(estAnnulation({ masseG: 5, remarques: 'Annule le mouvement sans date' })).toBe(false);
    expect(estAnnulation({ masseG: -5, remarques: ' Annule le mouvement sans date ' })).toBe(true);
  });

  it('construireAnnulation recopie et oppose la masse', () => {
    const v = construireAnnulation(sortie(2), S + 10);
    expect(v['Identifiant']).toEqual({ type: 'texte', valeur: 'EXA-1' });
    expect(v['Masse (g)']).toEqual({ type: 'nombre', valeur: -250 });
    expect(v['Date']).toEqual({ type: 'date', serie: S + 10 });
    expect(v['Porte sur']).toEqual({ type: 'texte', valeur: 'trié' });
    expect(v['Destination / Chantier']).toEqual({ type: 'texte', valeur: 'Chantier X' });
    expect(v['Remarques']).toEqual({ type: 'texte', valeur: 'Annule le mouvement du 12/11/2026' });
    expect(remarqueAnnulation(null)).toBe('Annule le mouvement sans date');
    expect(() => construireAnnulation(sortie(2, { masseG: -1 }), S)).toThrow();
    expect(() => construireAnnulation(sortie(2, { typeMouvement: 'fusion sortie' }), S)).toThrow();
  });
});

describe('memeMouvement (10.1 D-14)', () => {
  it('même ligne et même contenu : le même mouvement', () => {
    expect(memeMouvement(sortie(2), sortie(2))).toBe(true);
  });

  it.each<[string, Partial<MouvementAffiche>]>([
    ['la ligne', { ligne: 3 }],
    ['l’identifiant', { identifiant: 'EXA-2' }],
    ['l’identifiant absent', { identifiant: null }],
    ['la date', { date: S + 1 }],
    ['la date absente', { date: null }],
    ['le type', { typeMouvement: 'vente' }],
    ['le type absent', { typeMouvement: null }],
    ['le stock visé', { porteSur: 'brut' }],
    ['la masse', { masseG: 250.01 }],
    ['la masse absente', { masseG: null }],
  ])('%s diffère : un autre mouvement', (_nom, extra) => {
    expect(memeMouvement(sortie(2), sortie(2, extra))).toBe(false);
    expect(memeMouvement(sortie(2, extra), sortie(2))).toBe(false);
  });

  it('une masse absente n’est pas une masse nulle', () => {
    expect(memeMouvement(sortie(2, { masseG: null }), sortie(2, { masseG: 0 }))).toBe(false);
  });

  it('valeurs absentes des deux côtés : le même mouvement', () => {
    const vide = {
      identifiant: null,
      date: null,
      typeMouvement: null,
      porteSur: null,
      masseG: null,
    };
    expect(memeMouvement(sortie(2, vide), sortie(2, vide))).toBe(true);
  });

  it('casse, « Porte sur » absent et arrondi : comme pour reconnaître une annulation', () => {
    expect(
      memeMouvement(
        sortie(2),
        sortie(2, {
          identifiant: 'exa-1',
          typeMouvement: 'Sortie chantier',
          porteSur: null,
          masseG: 250 + 1e-10,
        }),
      ),
    ).toBe(true);
  });
});
