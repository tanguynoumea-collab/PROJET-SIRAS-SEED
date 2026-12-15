import { describe, expect, it } from 'vitest';
import { classeurV2, lotV2, mouvementV2, testV2 } from '../../../tests/fabriques/classeurV2';
import type { ValeurCellule } from '../modele/types';
import { ecritureRetrouvee, ligneRelueConforme, type EcritureAttendue } from './ecritureRetrouvee';

const texte = (valeur: string): ValeurCellule => ({ type: 'texte', valeur });
const nombre = (valeur: number): ValeurCellule => ({ type: 'nombre', valeur });
const date = (serie: number): ValeurCellule => ({ type: 'date', serie });

const valeursSortie = (remarques: string): Record<string, ValeurCellule> => ({
  Identifiant: texte('EXA-250001'),
  Date: date(46000),
  'Type de mouvement': texte('sortie chantier'),
  'Porte sur': texte('trié'),
  'Masse (g)': nombre(10),
  Remarques: texte(remarques),
});

const ajoutMouvement = (remarques: string): EcritureAttendue => ({
  completion: null,
  ajouts: [{ table: 'TabMouvements', ligne: 2, valeurs: valeursSortie(remarques) }],
});

const base = (m: Parameters<typeof mouvementV2>[1]) =>
  classeurV2([lotV2(2)], [mouvementV2(2, { identifiant: 'EXA-250001', ...m })]);

describe('ecritureRetrouvee : mouvement ajouté', () => {
  it('U+000B retiré à l’écriture : la relecture sans ce caractère est conforme', () => {
    const relu = base({ remarques: 'collédepuis Word' });
    expect(ecritureRetrouvee(relu, ajoutMouvement('collé\u000bdepuis Word'))).toBe(true);
  });

  it('un autre texte relu n’est pas conforme', () => {
    const relu = base({ remarques: 'autre texte' });
    expect(ecritureRetrouvee(relu, ajoutMouvement('collé\u000bdepuis Word'))).toBe(false);
  });

  it('\\r\\n écrit et \\n relu se valent', () => {
    const relu = base({ remarques: 'a\nb' });
    expect(ecritureRetrouvee(relu, ajoutMouvement('a\r\nb'))).toBe(true);
  });

  it('colonne de saisie non écrite : vide conforme, remplie non conforme', () => {
    expect(
      ecritureRetrouvee(base({ remarques: 'x', destination: null }), ajoutMouvement('x')),
    ).toBe(true);
    expect(ecritureRetrouvee(base({ remarques: 'x', destination: 'X' }), ajoutMouvement('x'))).toBe(
      false,
    );
  });

  it('ligne absente ou ligne indéfinie : false', () => {
    const relu = classeurV2([lotV2(2)], []);
    expect(ecritureRetrouvee(relu, ajoutMouvement('x'))).toBe(false);
    expect(
      ecritureRetrouvee(base({ remarques: 'x' }), {
        completion: null,
        ajouts: [{ table: 'TabMouvements', ligne: undefined, valeurs: valeursSortie('x') }],
      }),
    ).toBe(false);
  });

  it('en-tête inconnu : false, sans exception', () => {
    const relu = base({ remarques: 'x' });
    const attendu: EcritureAttendue = {
      completion: null,
      ajouts: [
        {
          table: 'TabMouvements',
          ligne: 2,
          valeurs: { ...valeursSortie('x'), 'Colonne fantôme': texte('y') },
        },
      ],
    };
    expect(ecritureRetrouvee(relu, attendu)).toBe(false);
  });
});

describe('ecritureRetrouvee : complétion du lot', () => {
  const completion = (masse: number, serie: number): EcritureAttendue => ({
    completion: {
      ligne: 10,
      valeurs: { 'Masse triée (g)': nombre(masse), 'Date de tri': date(serie) },
    },
    ajouts: [],
  });

  it('colonnes écrites conformes : true', () => {
    const relu = classeurV2([lotV2(10, { masseTrieeG: 250.5, dateTri: 46010 })]);
    expect(ecritureRetrouvee(relu, completion(250.5, 46010))).toBe(true);
  });

  it('masse ou date différente : false', () => {
    const relu = classeurV2([lotV2(10, { masseTrieeG: 250.5, dateTri: 46010 })]);
    expect(ecritureRetrouvee(relu, completion(251, 46010))).toBe(false);
    expect(ecritureRetrouvee(relu, completion(250.5, 46011))).toBe(false);
  });

  it('lot absent à cette ligne : false', () => {
    const relu = classeurV2([lotV2(11)]);
    expect(ecritureRetrouvee(relu, completion(250.5, 46010))).toBe(false);
  });
});

describe('ecritureRetrouvee : test ajouté', () => {
  const attendu = (ligne: number | undefined): EcritureAttendue => ({
    completion: null,
    ajouts: [
      {
        table: 'TabTests',
        ligne,
        valeurs: {
          Identifiant: texte('EXA-250001'),
          Date: date(46000),
          Type: texte('comptage'),
          'Graines par gramme': nombre(50),
        },
      },
    ],
  });
  const relu = classeurV2(
    [lotV2(2)],
    [],
    [testV2(3, { identifiant: 'EXA-250001', date: 46000, type: 'comptage', grainesParGramme: 50 })],
  );

  it('conforme : true', () => {
    expect(ecritureRetrouvee(relu, attendu(3))).toBe(true);
  });

  it('ligne indéfinie ou absente : false', () => {
    expect(ecritureRetrouvee(relu, attendu(undefined))).toBe(false);
    expect(ecritureRetrouvee(relu, attendu(4))).toBe(false);
  });
});

describe('ligneRelueConforme : mode fiche (07.3 D-01)', () => {
  const minimales: Record<string, ValeurCellule> = {
    Identifiant: texte('EXA-250002'),
    'Numéro de lot': texte('250002'),
    Espèce: texte('Exemplum montanum'),
    'Date de réception': date(45902),
  };
  const completes: Record<string, ValeurCellule> = {
    ...minimales,
    Commune: texte('Commune Nord'),
    Site: texte('Site A'),
    'Masse brute (g)': nombre(1000),
  };
  const nettoye = { commune: null, site: null, masseBruteG: null } as const;

  it('colonnes non écrites remplies : fiche refuse, completion accepte', () => {
    const lot = lotV2(2);
    expect(ligneRelueConforme('TabStock', lot, minimales, 'fiche')).toBe(false);
    expect(ligneRelueConforme('TabStock', lot, minimales, 'completion')).toBe(true);
  });

  it('colonnes completable remplies et non écrites : conforme', () => {
    expect(ligneRelueConforme('TabStock', lotV2(2, nettoye), minimales, 'fiche')).toBe(true);
    const gestes = lotV2(2, {
      ...nettoye,
      dateTri: 46010,
      cloture: 'Introuvable',
      dateCloture: 46011,
      clotureAnnulee: 46012,
    });
    expect(ligneRelueConforme('TabStock', gestes, minimales, 'fiche')).toBe(true);
  });

  it.each([
    ['lieuStockage', { lieuStockage: 'Armoire' }],
    ['remarques', { remarques: 'autre fiche' }],
    ['secondClient', { secondClient: 'Programme Y' }],
  ] as const)(
    'colonne de saisie non écrite et non completable remplie (%s) : refusée',
    (_n, extra) => {
      expect(
        ligneRelueConforme('TabStock', lotV2(2, { ...nettoye, ...extra }), minimales, 'fiche'),
      ).toBe(false);
    },
  );

  it('valeurs complètes sur le même lot : conforme', () => {
    expect(ligneRelueConforme('TabStock', lotV2(2), completes, 'fiche')).toBe(true);
  });

  it('le mode ajout reste strict sur les colonnes completable', () => {
    const lot = lotV2(2, { ...nettoye, dateTri: 46010 });
    expect(ligneRelueConforme('TabStock', lot, minimales, 'ajout')).toBe(false);
    expect(ligneRelueConforme('TabStock', lot, minimales, 'fiche')).toBe(true);
  });
});
