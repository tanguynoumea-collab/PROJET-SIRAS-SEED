import { describe, expect, it } from 'vitest';
import type { EtatCapacite, NomCapacite, Plateforme, StatutCapacite } from '../plateforme/types';
import { MESSAGE_BASE_EN_REPLI } from '../base/erreurs';
import { calculerDisponibilites } from './disponibilitesReception';

function capacites(
  surcharge: Partial<Record<NomCapacite, StatutCapacite>> = {},
): Plateforme['capacites'] {
  const noms: NomCapacite[] = ['sample', 'assets', 'db', 'downloads'];
  return Object.fromEntries(
    noms.map((nom): [NomCapacite, EtatCapacite] => [
      nom,
      { nom, statut: surcharge[nom] ?? 'disponible' },
    ]),
  ) as Plateforme['capacites'];
}

const LIMITES = { maxPromptBytes: 1000, imagesMax: 4, modelTiers: null } as const;

const calcul = (
  surcharge: Partial<Record<NomCapacite, StatutCapacite>> = {},
  limites: Plateforme['limitesSample'] = LIMITES,
  statutBase: 'chargement' | 'pret' | 'erreur' = 'pret',
  baseEnRepli = false,
) =>
  calculerDisponibilites({
    capacites: capacites(surcharge),
    limitesSample: limites,
    statutBase,
    baseEnRepli,
  });

describe('calculerDisponibilites', () => {
  it('tout disponible : tout permis', () => {
    const d = calcul();
    for (const p of Object.values(d)) expect(p).toEqual({ permis: true, raison: null });
  });

  it('niveau complexe permis si modelTiers contient complex', () => {
    expect(
      calcul({}, { ...LIMITES, modelTiers: ['default', 'complex'] }).niveauComplexe.permis,
    ).toBe(true);
  });

  it('modelTiers sans complex : niveau complexe refusé avec raison', () => {
    const d = calcul({}, { ...LIMITES, modelTiers: ['default', 'quick'] });
    expect(d.niveauComplexe.permis).toBe(false);
    expect(d.niveauComplexe.raison).toMatch(/complexe/);
  });

  it('sample absent : lecture refusée, saisie manuelle permise', () => {
    const d = calcul({ sample: 'absente' }, null);
    expect(d.lecture.permis).toBe(false);
    expect(d.lecture.raison).toMatch(/La lecture par Claude n'est pas disponible/);
    expect(d.saisieManuelle.permis).toBe(true);
    expect(d.enregistrement.permis).toBe(true);
    expect(d.niveauComplexe.permis).toBe(false);
  });

  it('imagesMax null ou < 1 : lecture refusée', () => {
    for (const imagesMax of [null, 0]) {
      const d = calcul({}, { ...LIMITES, imagesMax });
      expect(d.lecture).toEqual({
        permis: false,
        raison: "La lecture d'images n'est pas disponible.",
      });
    }
  });

  it('assets absent : photo, enregistrement et saisie manuelle refusés (lecture seule)', () => {
    const d = calcul({ assets: 'absente' });
    expect(d.ajoutPhoto.permis).toBe(false);
    expect(d.enregistrement.permis).toBe(false);
    expect(d.enregistrement.raison).toMatch(/lecture seule/);
    expect(d.saisieManuelle).toEqual(d.enregistrement);
    expect(d.lecture.permis).toBe(false);
  });

  it('db absent : ajout, lecture et enregistrement refusés', () => {
    const d = calcul({ db: 'refusee' });
    expect(d.ajoutPhoto.raison).toMatch(/La file ne peut pas être conservée/);
    expect(d.lecture.permis).toBe(false);
    expect(d.enregistrement.permis).toBe(false);
    expect(d.saisieManuelle.permis).toBe(false);
  });

  it.each(['chargement', 'erreur'] as const)(
    'base %s : enregistrement, lecture, saisie refusés',
    (s) => {
      const d = calcul({}, LIMITES, s);
      for (const p of [d.enregistrement, d.lecture, d.saisieManuelle]) {
        expect(p).toEqual({ permis: false, raison: "Votre base n'est pas encore ouverte." });
      }
      expect(d.ajoutPhoto.permis).toBe(true);
    },
  );

  it('capacité indisponible ou refusée : jamais permise', () => {
    expect(calcul({ sample: 'indisponible' }).lecture.permis).toBe(false);
    expect(calcul({ sample: 'refusee' }).lecture.permis).toBe(false);
  });

  it('base en repli : enregistrement et saisie refusés, photo et lecture permises', () => {
    const d = calcul({}, LIMITES, 'pret', true);
    expect(d.enregistrement).toEqual({ permis: false, raison: MESSAGE_BASE_EN_REPLI });
    expect(d.saisieManuelle).toEqual(d.enregistrement);
    expect(d.ajoutPhoto.permis).toBe(true);
    expect(d.lecture.permis).toBe(true);
  });

  it('base en repli : db ou assets absent reste prioritaire', () => {
    expect(calcul({ db: 'absente' }, LIMITES, 'pret', true).enregistrement.raison).toMatch(
      /La file ne peut pas/,
    );
    expect(calcul({ assets: 'absente' }, LIMITES, 'pret', true).enregistrement.raison).toMatch(
      /lecture seule/,
    );
  });
});
