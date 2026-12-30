import { describe, expect, it } from 'vitest';
import type { AttributsEspece } from '../modele/typesV2';
import { ErreurEcriture } from '../xlsx/cellules';
import {
  attributApres,
  estFormule,
  memeAttribut,
  modificationRetrouvee,
  type ModificationEspece,
} from './modification';

const vide = { etat: 'non_renseigne' } as const;
const texte = (valeur: string) => ({ etat: 'renseigne', valeur }) as const;
const nombre = (valeur: number) => ({ etat: 'renseigne', valeur }) as const;

describe('memeAttribut', () => {
  it('distingue les états', () => {
    expect(memeAttribut(vide, vide)).toBe(true);
    expect(memeAttribut(vide, texte('a'))).toBe(false);
    expect(memeAttribut(texte('12'), { etat: 'illisible', texte: '12' })).toBe(false);
  });

  it('compare les textes exactement', () => {
    expect(memeAttribut(texte('Rosa'), texte('Rosa'))).toBe(true);
    expect(memeAttribut(texte('Rosa'), texte('Rosa '))).toBe(false);
    expect(memeAttribut(texte('Rosa'), texte('rosa'))).toBe(false);
  });

  it('compare les nombres à 1e-9 près', () => {
    expect(memeAttribut(nombre(0.3), nombre(0.1 + 0.2))).toBe(true);
    expect(memeAttribut(nombre(12), nombre(12.000001))).toBe(false);
    expect(memeAttribut(nombre(12), texte('12'))).toBe(false);
  });

  it('compare les illisibles par leur texte et la présence d’une formule', () => {
    const lu = { etat: 'illisible', texte: 'abc' } as const;
    const formule = { ...lu, formule: true } as const;
    expect(memeAttribut(lu, { ...lu })).toBe(true);
    expect(memeAttribut(lu, { etat: 'illisible', texte: 'abd' })).toBe(false);
    expect(memeAttribut(lu, formule)).toBe(false);
    expect(memeAttribut(formule, { ...formule })).toBe(true);
  });
});

describe('attributApres et estFormule', () => {
  it('rend l’attribut que la relecture doit porter', () => {
    expect(attributApres(null)).toEqual(vide);
    expect(attributApres({ type: 'texte', valeur: 'Exempla\u0001ceae' })).toEqual(
      texte('Exemplaceae'),
    );
    expect(attributApres({ type: 'nombre', valeur: 12.5 })).toEqual(nombre(12.5));
  });

  it('refuse une date : aucune colonne d’attribut n’en porte', () => {
    expect(() => attributApres({ type: 'date', serie: 46000 })).toThrow(ErreurEcriture);
    expect(() => attributApres({ type: 'date', serie: 46000 })).toThrow(
      expect.objectContaining({ code: 'valeur_invalide' }) as Error,
    );
  });

  it('reconnaît la seule cellule à formule', () => {
    expect(estFormule({ etat: 'illisible', texte: '', formule: true })).toBe(true);
    expect(estFormule({ etat: 'illisible', texte: 'abc' })).toBe(false);
    expect(estFormule(vide)).toBe(false);
  });
});

describe('modificationRetrouvee', () => {
  const relue: AttributsEspece = {
    ligne: 3,
    code: 'EXM',
    espece: 'Exemplum montanum',
    famille: texte('Exemplaceae'),
    port: vide,
    endemisme: vide,
    milieu: vide,
    typeGraine: vide,
    dureeConservation: vide,
    seuilMinimal: nombre(12.5),
  };
  const modification: ModificationEspece = {
    ligne: 3,
    code: 'EXM',
    espece: 'Exemplum montanum',
    champs: {
      famille: { avant: vide, apres: { type: 'texte', valeur: 'Exemplaceae' } },
      port: { avant: texte('arbre'), apres: null },
      seuilMinimal: { avant: nombre(10), apres: { type: 'nombre', valeur: 12.5 } },
    },
  };

  it('dit oui quand la ligne porte toutes les nouvelles valeurs, vidage compris', () => {
    expect(modificationRetrouvee([relue], modification)).toBe(true);
  });

  it('dit non quand un champ manque ou n’a pas été vidé', () => {
    expect(modificationRetrouvee([{ ...relue, famille: vide }], modification)).toBe(false);
    expect(modificationRetrouvee([{ ...relue, port: texte('arbre') }], modification)).toBe(false);
  });

  it('dit non quand la ligne a disparu, ou que le code ou le nom a changé', () => {
    expect(modificationRetrouvee([], modification)).toBe(false);
    expect(modificationRetrouvee([{ ...relue, ligne: 4 }], modification)).toBe(false);
    expect(modificationRetrouvee([{ ...relue, code: null }], modification)).toBe(false);
    expect(modificationRetrouvee([{ ...relue, espece: 'Silva specimen' }], modification)).toBe(
      false,
    );
  });
});
