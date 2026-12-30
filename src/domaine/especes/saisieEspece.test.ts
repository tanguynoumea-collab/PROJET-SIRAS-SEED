import { describe, expect, it } from 'vitest';
import type { AttributsEspece } from '../modele/typesV2';
import type { CleAttribut } from './attributs';
import {
  controlerSaisie,
  propositions,
  rebaserSaisie,
  saisieInitiale,
  type SaisieEspece,
} from './saisieEspece';

const lisible = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

const vide = { etat: 'non_renseigne' } as const;
const renseigne = <T>(valeur: T) => ({ etat: 'renseigne', valeur }) as const;

function espece(p: Partial<AttributsEspece> = {}): AttributsEspece {
  return {
    ligne: 7,
    code: 'SPE',
    espece: 'Silva specimen',
    famille: vide,
    port: vide,
    endemisme: vide,
    milieu: vide,
    typeGraine: vide,
    dureeConservation: vide,
    seuilMinimal: vide,
    ...p,
  };
}

function saisir(a: AttributsEspece, textes: Partial<Record<CleAttribut, string>>): SaisieEspece {
  const s = { ...saisieInitiale(a) };
  for (const [cle, texte] of Object.entries(textes) as [CleAttribut, string][]) {
    s[cle] = { texte, vider: false };
  }
  return s;
}

function vider(a: AttributsEspece, cle: CleAttribut): SaisieEspece {
  return { ...saisieInitiale(a), [cle]: { ...saisieInitiale(a)[cle], vider: true } };
}

const VIDER = 'Pour effacer cette valeur, utilisez Vider';
const FORMAT_DUREE = 'Indiquez un nombre entier de mois, plus grand que 0.';
const FORMAT_SEUIL =
  'Indiquez une masse en grammes plus grande que 0, avec deux décimales au plus.';
const TROP_GRAND = 'Ce nombre est trop grand : 1 000 000 000 au plus.';

describe('D-06 : ce qu’une saisie change', () => {
  const origine = espece({ famille: renseigne('Rosaceae'), seuilMinimal: renseigne(500) });

  it('ne change rien à l’ouverture', () => {
    expect(controlerSaisie(origine, saisieInitiale(origine))).toEqual({
      erreurs: {},
      changements: [],
      modification: null,
    });
  });

  it('ignore les espaces de bord et une autre écriture du même nombre', () => {
    const c = controlerSaisie(
      origine,
      saisir(origine, { famille: 'Rosaceae   ', seuilMinimal: '500,0' }),
    );
    expect(c).toEqual({ erreurs: {}, changements: [], modification: null });
  });

  it('écrit le texte initial d’un nombre avec une virgule, sans séparateur de milliers', () => {
    const a = espece({ seuilMinimal: renseigne(1234.5) });
    expect(saisieInitiale(a).seuilMinimal).toEqual({ texte: '1234,5', vider: false });
  });

  it('ne contrôle pas un nombre venu d’Excel tant qu’on n’y touche pas', () => {
    const a = espece({ seuilMinimal: renseigne(12.345) });
    expect(controlerSaisie(a, saisieInitiale(a)).erreurs).toEqual({});
  });

  it('remplit un champ vide', () => {
    const c = controlerSaisie(origine, saisir(origine, { port: '  arbre ' }));
    expect(c.modification).toEqual({
      ligne: 7,
      code: 'SPE',
      espece: 'Silva specimen',
      champs: { port: { avant: vide, apres: { type: 'texte', valeur: 'arbre' } } },
    });
  });

  it('corrige un champ rempli', () => {
    const c = controlerSaisie(origine, saisir(origine, { seuilMinimal: '750' }));
    expect(c.modification?.champs).toEqual({
      seuilMinimal: { avant: renseigne(500), apres: { type: 'nombre', valeur: 750 } },
    });
  });

  it('vide un champ rempli avec « Vider »', () => {
    const c = controlerSaisie(origine, vider(origine, 'seuilMinimal'));
    expect(c.modification?.champs).toEqual({
      seuilMinimal: { avant: renseigne(500), apres: null },
    });
  });

  it('refuse un texte effacé à la main sur une valeur renseignée', () => {
    const c = controlerSaisie(origine, saisir(origine, { famille: '  ', seuilMinimal: '' }));
    expect(c.erreurs).toEqual({ famille: VIDER, seuilMinimal: VIDER });
    expect(c.modification).toBeNull();
  });

  it('ne modifie rien si une seule saisie est en erreur, et garde les autres changements', () => {
    const c = controlerSaisie(origine, saisir(origine, { port: 'arbre', seuilMinimal: 'abc' }));
    expect(c.modification).toBeNull();
    expect(c.changements.map((x) => x.cle)).toEqual(['port']);
    expect(Object.keys(c.erreurs)).toEqual(['seuilMinimal']);
  });

  it('récapitule dans l’ordre d’affichage', () => {
    const a = espece({
      seuilMinimal: renseigne(500),
      dureeConservation: renseigne(24),
    });
    const s = {
      ...saisir(a, { famille: 'Exemplaceae', seuilMinimal: '1000' }),
      dureeConservation: { texte: '24', vider: true },
    };
    const lignes = controlerSaisie(a, s).changements.map((x) =>
      lisible(`${x.libelle} : ${x.avant} → ${x.apres}`),
    );
    expect(lignes).toEqual([
      'Seuil minimal : 500 g → 1 000 g',
      'Durée de conservation : 24 mois → non renseigné',
      'Famille : non renseigné → Exemplaceae',
    ]);
  });
});

describe('D-04 : cellules illisibles et formules', () => {
  const illisible = espece({
    dureeConservation: { etat: 'illisible', texte: '24 mois environ' },
  });

  it('ouvre un champ illisible vide, et ne change rien s’il reste vide', () => {
    expect(saisieInitiale(illisible).dureeConservation).toEqual({ texte: '', vider: false });
    expect(controlerSaisie(illisible, saisieInitiale(illisible)).changements).toEqual([]);
    expect(
      controlerSaisie(illisible, saisir(illisible, { dureeConservation: ' ' })).erreurs,
    ).toEqual({});
  });

  it('corrige ou vide une cellule illisible', () => {
    const corrige = controlerSaisie(illisible, saisir(illisible, { dureeConservation: '24' }));
    expect(corrige.modification?.champs.dureeConservation?.apres).toEqual({
      type: 'nombre',
      valeur: 24,
    });
    const vidage = controlerSaisie(illisible, vider(illisible, 'dureeConservation'));
    expect(vidage.modification?.champs.dureeConservation?.apres).toBeNull();
  });

  it('ignore une case à formule, même avec un texte saisi ou « Vider »', () => {
    const a = espece({ port: { etat: 'illisible', texte: 'arbre', formule: true } });
    for (const s of [saisir(a, { port: 'liane' }), vider(a, 'port')]) {
      expect(controlerSaisie(a, s)).toEqual({ erreurs: {}, changements: [], modification: null });
    }
  });
});

describe('D-07 : durée de conservation', () => {
  const a = espece();
  const controle = (texte: string) => controlerSaisie(a, saisir(a, { dureeConservation: texte }));

  it.each([
    ['24', 24],
    [' 24 ', 24],
    ['1 000', 1000],
    ['1\u00a0000', 1000],
    ['1\u202f000', 1000],
    ['1000000000', 1_000_000_000],
  ])('admet « %s »', (texte, valeur) => {
    expect(controle(texte).modification?.champs.dureeConservation?.apres).toEqual({
      type: 'nombre',
      valeur,
    });
  });

  it.each(['0', '-3', '12,5', '12.5', '24 mois', '10 00', '1e3', 'abc'])('refuse « %s »', (t) => {
    expect(controle(t)).toMatchObject({
      erreurs: { dureeConservation: FORMAT_DUREE },
      modification: null,
    });
  });

  it.each(['1000000001', '1 000 000 001', '9'.repeat(400)])(
    'refuse « %s » comme trop grand',
    (t) => {
      expect(controle(t).erreurs.dureeConservation).toBe(TROP_GRAND);
    },
  );
});

describe('D-07 : seuil minimal, jamais arrondi', () => {
  const a = espece();
  const controle = (texte: string) => controlerSaisie(a, saisir(a, { seuilMinimal: texte }));

  it.each([
    ['500', 500],
    ['12,5', 12.5],
    ['12.50', 12.5],
    ['0,01', 0.01],
    ['1 000', 1000],
    ['1\u00a0000', 1000],
    ['1\u202f000', 1000],
    ['12 000,25', 12000.25],
    ['1000000000', 1_000_000_000],
  ])('admet « %s »', (texte, valeur) => {
    expect(controle(texte).modification?.champs.seuilMinimal?.apres).toEqual({
      type: 'nombre',
      valeur,
    });
  });

  it.each(['0', '0,00', '0,004', '12,345', '10 00', '1  000', '1000 000', '-5', '1e3', 'abc'])(
    'refuse « %s »',
    (t) => {
      expect(controle(t)).toMatchObject({
        erreurs: { seuilMinimal: FORMAT_SEUIL },
        modification: null,
      });
    },
  );

  it.each(['1000000000,01', '9'.repeat(400)])('refuse « %s » comme trop grand', (t) => {
    expect(controle(t).erreurs.seuilMinimal).toBe(TROP_GRAND);
  });
});

describe('D-07 : textes', () => {
  const a = espece();
  const controle = (texte: string) => controlerSaisie(a, saisir(a, { milieu: texte }));

  it('retire les caractères interdits puis les espaces de bord', () => {
    expect(controle('\u0001 forêt\u0007 sèche \u0002').modification?.champs.milieu?.apres).toEqual({
      type: 'texte',
      valeur: 'forêt sèche',
    });
  });

  it('admet 200 caractères et en refuse 201', () => {
    expect(controle(` ${'a'.repeat(200)} `).erreurs).toEqual({});
    expect(controle('a'.repeat(201)).erreurs).toEqual({ milieu: '200 caractères au plus.' });
  });
});

describe('D-10 : base changée pendant la saisie', () => {
  const ancienne = espece({ seuilMinimal: renseigne(500), famille: renseigne('A') });

  it('garde la saisie et montre la valeur relue dans « Avant »', () => {
    const nouvelle = espece({ seuilMinimal: renseigne(600), famille: renseigne('A') });
    const s = rebaserSaisie(ancienne, nouvelle, saisir(ancienne, { seuilMinimal: '1000' }));
    expect(s.seuilMinimal.texte).toBe('1000');
    expect(
      controlerSaisie(nouvelle, s).changements.map((x) => lisible(`${x.avant} → ${x.apres}`)),
    ).toEqual(['600 g → 1 000 g']);
  });

  it('met un champ intact à la valeur relue : jamais de retour silencieux à l’ancienne', () => {
    const nouvelle = espece({ seuilMinimal: renseigne(500), famille: renseigne('B') });
    const s = rebaserSaisie(ancienne, nouvelle, saisir(ancienne, { seuilMinimal: '1000' }));
    expect(s.famille).toEqual({ texte: 'B', vider: false });
    expect(controlerSaisie(nouvelle, s).changements.map((x) => x.cle)).toEqual(['seuilMinimal']);
  });

  it('garde une saisie en erreur', () => {
    const nouvelle = espece({ seuilMinimal: renseigne(600), famille: renseigne('A') });
    const s = rebaserSaisie(ancienne, nouvelle, saisir(ancienne, { seuilMinimal: 'abc' }));
    expect(s.seuilMinimal.texte).toBe('abc');
  });

  it('garde « Vider » sur un champ changé ailleurs', () => {
    const nouvelle = espece({ seuilMinimal: renseigne(600), famille: renseigne('A') });
    const s = rebaserSaisie(ancienne, nouvelle, vider(ancienne, 'seuilMinimal'));
    expect(s.seuilMinimal.vider).toBe(true);
    expect(controlerSaisie(nouvelle, s).modification?.champs.seuilMinimal).toEqual({
      avant: renseigne(600),
      apres: null,
    });
  });

  it('ne change plus rien si le champ à vider est relu déjà vide', () => {
    const nouvelle = espece({ famille: renseigne('A') });
    const s = rebaserSaisie(ancienne, nouvelle, vider(ancienne, 'seuilMinimal'));
    expect(controlerSaisie(nouvelle, s).changements).toEqual([]);
  });

  it('ne change plus rien si la valeur saisie est celle relue', () => {
    const nouvelle = espece({ seuilMinimal: renseigne(1000), famille: renseigne('A') });
    const s = rebaserSaisie(ancienne, nouvelle, saisir(ancienne, { seuilMinimal: '1 000' }));
    expect(controlerSaisie(nouvelle, s)).toEqual({
      erreurs: {},
      changements: [],
      modification: null,
    });
  });
});

describe('D-15 : propositions de valeurs déjà saisies', () => {
  const avec = (...familles: (string | null)[]) =>
    familles.map((f) => espece({ famille: f === null ? vide : renseigne(f) }));

  it('garde sans doublon l’orthographe la plus fréquente, dans l’ordre français', () => {
    const l = avec('zeta', 'ebenacees', 'Ébénacées', 'Ébénacées ', null, 'Fictivacées');
    expect(propositions(l, 'famille')).toEqual(['Ébénacées', 'Fictivacées', 'zeta']);
  });

  it('ignore les illisibles et ne propose rien pour les nombres', () => {
    const l = [espece({ famille: { etat: 'illisible', texte: '12' }, seuilMinimal: renseigne(5) })];
    expect(propositions(l, 'famille')).toEqual([]);
    expect(propositions(l, 'seuilMinimal')).toEqual([]);
    expect(propositions(l, 'dureeConservation')).toEqual([]);
  });
});
