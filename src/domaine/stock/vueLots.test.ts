import { describe, expect, it } from 'vitest';
import { classeurV2, lotV2, mouvementV2, testV2 } from '../../../tests/fabriques/classeurV2';
import { calculerVue, familleStatut } from './vueLots';

describe('calculerVue', () => {
  it('calcule restant, statut et sortie du brut', () => {
    const lot = lotV2(2, { identifiant: 'EXA-1', masseTrieeG: 500 });
    const vue = calculerVue(
      classeurV2(
        [lot],
        [
          mouvementV2(2, { identifiant: 'EXA-1', masseG: 120 }),
          mouvementV2(3, { identifiant: 'exa-1', masseG: 50, porteSur: 'brut' }),
        ],
      ),
    );
    const lc = vue.lots[0]!;
    expect(lc.restantG).toBe(380);
    expect(lc.statut).toBe('Disponible');
    expect(lc.sortiBrutG).toBe(50);
    expect(lc.mouvements).toHaveLength(2);
  });

  it('statuts selon les masses et la clôture', () => {
    const vue = calculerVue(
      classeurV2(
        [
          lotV2(2, { identifiant: 'A-1', masseBruteG: null, masseTrieeG: null }),
          lotV2(3, { identifiant: 'A-2', masseTrieeG: null }),
          lotV2(4, { identifiant: 'A-3', masseTrieeG: 100 }),
          lotV2(5, { identifiant: 'A-4', cloture: 'Éliminé' }),
          lotV2(6, { identifiant: 'A-5', cloture: 'Éliminé', clotureAnnulee: 46000 }),
        ],
        [mouvementV2(2, { identifiant: 'A-3', masseG: 100 })],
      ),
    );
    const parId = (id: string): string => vue.lots.find((l) => l.lot.identifiant === id)!.statut;
    expect(parId('A-1')).toBe('Masse inconnue');
    expect(parId('A-2')).toBe('À trier');
    expect(parId('A-3')).toBe('Épuisé');
    expect(parId('A-4')).toBe('Éliminé');
    expect(parId('A-5')).toBe('Disponible');
    expect(vue.compteurs['À trier']).toBe(1);
  });

  it('détecte les identifiants en double à la casse près', () => {
    const vue = calculerVue(
      classeurV2([lotV2(2, { identifiant: 'EXA-1' }), lotV2(3, { identifiant: 'exa-1' })]),
    );
    expect(vue.lots.every((l) => l.identifiantEnDouble)).toBe(true);
  });

  it('range les mouvements sans lot parmi les non rattachés', () => {
    const vue = calculerVue(
      classeurV2(
        [lotV2(2, { identifiant: 'EXA-1' })],
        [
          mouvementV2(2, { identifiant: null }),
          mouvementV2(3, { identifiant: 'INCONNU-9' }),
          mouvementV2(4, { identifiant: 'EXA-1' }),
        ],
      ),
    );
    expect(vue.mouvementsNonRattaches.map((m) => m.ligne)).toEqual([2, 3]);
    expect(vue.mouvements.find((m) => m.mouvement.ligne === 3)!.lot).toBeNull();
    expect(vue.mouvements.find((m) => m.mouvement.ligne === 4)!.lot?.ligne).toBe(2);
  });

  it('dernier comptage, dernier test et graines disponibles', () => {
    const vue = calculerVue(
      classeurV2(
        [lotV2(2, { identifiant: 'EXA-1', masseTrieeG: 10 })],
        [],
        [
          testV2(2, { identifiant: 'EXA-1', date: 46000, grainesParGramme: 40 }),
          testV2(3, { identifiant: 'EXA-1', date: 46100, grainesParGramme: 50 }),
          testV2(4, {
            identifiant: 'EXA-1',
            type: 'germination',
            date: 46050,
            grainesParGramme: null,
            tauxGermination: 0.72,
          }),
        ],
      ),
    );
    const lc = vue.lots[0]!;
    expect(lc.dernierComptage).toEqual({ date: 46100, valeur: 50 });
    expect(lc.dernierTestGermination).toEqual({ date: 46050, valeur: 0.72 });
    expect(lc.grainesDisponibles).toBe(500);
    expect(lc.tests[0]!.ligne).toBe(3);
  });

  it('porte la clé normalisée de l’espèce, vide si absente (D-13)', () => {
    const vue = calculerVue(
      classeurV2([
        lotV2(2, { identifiant: 'A-1', espece: 'Exemplum  Montanum' }),
        lotV2(3, { identifiant: 'A-2', espece: null }),
        lotV2(4, { identifiant: 'A-3', espece: '' }),
      ]),
    );
    const de = (ligne: number) => vue.parLigne.get(ligne)!;
    expect(de(2).cleEspece).toBe('exemplum montanum');
    expect(de(2).code).toBe('EXA');
    expect(de(3).cleEspece).toBe('');
    expect(de(4).cleEspece).toBe('');
    expect(de(3).code).toBeNull();
  });

  it('familleStatut', () => {
    expect(familleStatut('Disponible')).toBe('disponible');
    expect(familleStatut('Épuisé (historique)')).toBe('cloture');
    expect(familleStatut('Épuisé')).toBe('epuise');
  });
});
