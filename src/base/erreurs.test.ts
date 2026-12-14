import { describe, expect, it } from 'vitest';
import { ErreurEcriture, type CodeErreurEcriture } from '../domaine/xlsx/cellules';
import {
  MESSAGES_DEPOT,
  MESSAGE_CELLULE_INTROUVABLE,
  MESSAGE_LIGNES_EPUISEES,
  MESSAGE_MOUVEMENTS_EPUISES,
  MESSAGE_TESTS_EPUISES,
  MESSAGE_VERROU,
  refusDepuisErreurEcriture,
  type ProfilRefusEcriture,
} from './erreurs';

const TOUS_LES_CODES: CodeErreurEcriture[] = [
  'colonne_formule',
  'colonne_non_saisissable',
  'colonne_inconnue',
  'desaccord_colonnes',
  'cellule_non_vide',
  'cellule_introuvable',
  'occurrences_multiples',
  'lignes_epuisees',
  'valeur_invalide',
  'integrite',
  'relecture',
  'ligne_introuvable',
  'identifiant_ambigu',
  'precondition_echouee',
  'colonne_non_completable',
];

const PROFIL_FICHE: ProfilRefusEcriture = {
  lignesEpuisees: (e) =>
    e.message.includes('TabTests') ? MESSAGE_TESTS_EPUISES : MESSAGE_LIGNES_EPUISEES,
  codesExposes: new Set(['cellule_non_vide', 'colonne_formule', 'integrite', 'relecture']),
};
const PROFIL_MOUVEMENT: ProfilRefusEcriture = {
  lignesEpuisees: () => MESSAGE_MOUVEMENTS_EPUISES,
  codesExposes: new Set(['cellule_non_vide', 'colonne_formule', 'integrite', 'relecture']),
};
const PROFIL_GESTE: ProfilRefusEcriture = {
  lignesEpuisees: () => MESSAGE_MOUVEMENTS_EPUISES,
  dejaFait: 'déjà fait',
  celluleIntrouvable: MESSAGE_CELLULE_INTROUVABLE,
  codesExposes: new Set([
    'ligne_introuvable',
    'identifiant_ambigu',
    'colonne_formule',
    'integrite',
    'relecture',
  ]),
};

const err = (code: CodeErreurEcriture, message = 'détail') => new ErreurEcriture(code, message);

describe('MESSAGE_VERROU', () => {
  it('est le message du dépôt', () => {
    expect(MESSAGE_VERROU).toBe(MESSAGES_DEPOT.verrou_occupe);
    expect(MESSAGE_VERROU).toContain('dans un instant');
  });
});

describe('refusDepuisErreurEcriture', () => {
  it('fiche : épuisement selon la table, codes exposés, reste en contrôle', () => {
    expect(refusDepuisErreurEcriture(err('lignes_epuisees', 'TabTests'), PROFIL_FICHE)).toEqual({
      code: 'lignes_epuisees',
      message: MESSAGE_TESTS_EPUISES,
    });
    expect(refusDepuisErreurEcriture(err('lignes_epuisees', 'TabStock'), PROFIL_FICHE)).toEqual({
      code: 'lignes_epuisees',
      message: MESSAGE_LIGNES_EPUISEES,
    });
    expect(refusDepuisErreurEcriture(err('relecture'), PROFIL_FICHE)).toEqual({
      code: 'relecture',
      message: 'détail',
    });
    expect(refusDepuisErreurEcriture(err('precondition_echouee'), PROFIL_FICHE)).toEqual({
      code: 'controle',
      message: 'détail',
    });
  });

  it('mouvement : épuisement des mouvements, cellule introuvable en contrôle', () => {
    expect(refusDepuisErreurEcriture(err('lignes_epuisees'), PROFIL_MOUVEMENT)).toEqual({
      code: 'lignes_epuisees',
      message: MESSAGE_MOUVEMENTS_EPUISES,
    });
    expect(refusDepuisErreurEcriture(err('cellule_introuvable'), PROFIL_MOUVEMENT).code).toBe(
      'controle',
    );
  });

  it('geste : déjà fait, cellule introuvable, codes exposés, reste en contrôle', () => {
    expect(refusDepuisErreurEcriture(err('cellule_non_vide'), PROFIL_GESTE)).toEqual({
      code: 'cellule_non_vide',
      message: 'déjà fait',
    });
    expect(refusDepuisErreurEcriture(err('precondition_echouee'), PROFIL_GESTE)).toEqual({
      code: 'precondition_echouee',
      message: 'déjà fait',
    });
    expect(refusDepuisErreurEcriture(err('cellule_introuvable'), PROFIL_GESTE)).toEqual({
      code: 'cellule_introuvable',
      message: MESSAGE_CELLULE_INTROUVABLE,
    });
    expect(refusDepuisErreurEcriture(err('identifiant_ambigu'), PROFIL_GESTE)).toEqual({
      code: 'identifiant_ambigu',
      message: 'détail',
    });
    expect(refusDepuisErreurEcriture(err('valeur_invalide'), PROFIL_GESTE).code).toBe('controle');
  });

  it.each([
    ['fiche', PROFIL_FICHE],
    ['mouvement', PROFIL_MOUVEMENT],
    ['geste', PROFIL_GESTE],
  ])('traduit les 15 codes sans exception (%s)', (_nom, profil) => {
    for (const code of TOUS_LES_CODES) {
      const r = refusDepuisErreurEcriture(err(code), profil);
      expect(r.message.length).toBeGreaterThan(0);
    }
  });
});
