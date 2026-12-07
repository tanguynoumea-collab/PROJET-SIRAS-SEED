import { describe, expect, it } from 'vitest';
import { CHAMPS_SAISIE } from '../controles/types';
import { saisieDepuisLecture, ZONE_DU_CHAMP } from './versSaisie';

const ch = (
  brut: string | null,
  valeur: string | null,
  confiance: 'sur' | 'a_verifier' | 'illisible' = 'sur',
) => ({ brut, valeur, confiance });

describe('saisieDepuisLecture', () => {
  it('numéro illisible : proposé ; lisible : lu', () => {
    const a = saisieDepuisLecture({ numero_lot: ch(null, null, 'illisible') });
    expect(a.saisie.textes.numeroLot).toBeUndefined();
    expect(a.saisie.origineNumero).toBe('propose');
    const b = saisieDepuisLecture({ numero_lot: ch('261201', '261201') });
    expect(b.saisie.textes.numeroLot).toBe('261201');
    expect(b.saisie.origineNumero).toBe('lu');
  });
  it('masse confirmée par la relecture du brut', () => {
    const r = saisieDepuisLecture({
      masse_triee: ch('1,25', '1.25'),
      masse_triee_unite: ch('kg', 'kg'),
    });
    expect(r.saisie.textes).toMatchObject({ masseTriee: '1,25', masseTrieeUnite: 'kg' });
    expect(r.indices.masseTriee?.confiance).toBe('sur');
  });
  it('masse divergente : à vérifier', () => {
    const r = saisieDepuisLecture({
      masse_triee: ch('1,25', '1250'),
      masse_triee_unite: ch('kg', 'kg'),
    });
    expect(r.saisie.textes.masseTriee).toBe('1,25');
    expect(r.indices.masseTriee?.confiance).toBe('a_verifier');
  });
  it('date confirmée', () => {
    const r = saisieDepuisLecture({ date_reception: ch('21/11/26', '21/11/2026') });
    expect(r.saisie.textes.dateReception).toBe('21/11/2026');
    expect(r.indices.dateReception?.confiance).toBe('sur');
  });
  it('date divergente : brut et à vérifier', () => {
    const r = saisieDepuisLecture({ date_reception: ch('21/11/26', '12/11/2026') });
    expect(r.saisie.textes.dateReception).toBe('21/11/26');
    expect(r.indices.dateReception?.confiance).toBe('a_verifier');
  });
  it('champ illisible : vide avec indice', () => {
    const r = saisieDepuisLecture({ espece: ch('x?', null, 'illisible') });
    expect(r.saisie.textes.espece).toBeUndefined();
    expect(r.indices.espece).toEqual({ confiance: 'illisible', brut: 'x?' });
  });
  it('comptage et germination', () => {
    const r = saisieDepuisLecture({
      resultat_comptage: ch('120', '120'),
      resultat_germination: ch('85', '85'),
    });
    expect(r.saisie.textes).toMatchObject({ grainesParGramme: '120', tauxGermination: '85' });
  });
  it('ZONE_DU_CHAMP couvre les 18 champs', () => {
    expect(Object.keys(ZONE_DU_CHAMP).sort()).toEqual([...CHAMPS_SAISIE].sort());
    expect(CHAMPS_SAISIE).toHaveLength(18);
  });
});
