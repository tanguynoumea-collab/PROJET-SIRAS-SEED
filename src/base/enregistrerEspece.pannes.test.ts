import { describe, expect, it } from 'vitest';
import { creerBancEspece, type BancEspece } from '../../tests/fabriques/bancEspece';
import { avecEspeces } from '../../tests/fixtures/attributsV2';
import type { CleAttribut } from '../domaine/especes/attributs';
import type { ModificationEspece } from '../domaine/especes/modification';
import type { ValeurCellule } from '../domaine/modele/types';
import { MESSAGE_VALEUR_CHANGEE, modifierEspece } from '../domaine/xlsx/modifierEspece';
import {
  enregistrerEspece,
  MESSAGE_BASE_CHANGEE_ESPECE,
  MESSAGE_ESPECE_DEPLACEE,
  MESSAGE_INTERROMPU_ESPECE,
  MESSAGE_NON_ENREGISTRE_ESPECE,
  type IssueEspece,
} from './enregistrerEspece';
import { MESSAGE_BASE_EN_REPLI } from './erreurs';
import type { BaseChargee, Depot } from './types';

const ALPHA = 'Genre-test alpha';

const attributsDe = (base: BaseChargee, espece = ALPHA) =>
  base.classeurV2.attributsEspeces.find((a) => a.espece === espece)!;

const nombre = (valeur: number): ValeurCellule => ({ type: 'nombre', valeur });

function modification(
  base: BaseChargee,
  valeurs: Partial<Record<CleAttribut, ValeurCellule | null>>,
): ModificationEspece {
  const lu = attributsDe(base);
  return {
    ligne: lu.ligne,
    code: lu.code,
    espece: lu.espece,
    champs: Object.fromEntries(
      Object.entries(valeurs).map(([cle, apres]) => [
        cle,
        { avant: lu[cle as CleAttribut], apres },
      ]),
    ),
  };
}

const duree = (base: BaseChargee, mois = 36): ModificationEspece =>
  modification(base, { dureeConservation: nombre(mois) });

const lancer = (b: BancEspece, m: ModificationEspece, base = b.base, depot = b.depot) =>
  enregistrerEspece(m, { depot, base });

function refusee(i: IssueEspece): Extract<IssueEspece, { type: 'refusee' }> {
  if (i.type !== 'refusee') throw new Error('issue inattendue : ' + i.type);
  return i;
}

const envois = (b: BancEspece, depuis: number): string[] =>
  b.claude
    .journal()
    .slice(depuis)
    .filter((l) => l.startsWith('assets.upload') || l.startsWith('db.set'));

/** Un second onglet enregistre ces octets avant nous, sur la même version de départ. */
async function autreOngletEnregistre(b: BancEspece, octets: Uint8Array): Promise<void> {
  b.etat.temps += 10_000;
  const autre = await b.depotAutreOnglet();
  await autre.enregistrer(octets, { seqCharge: b.base.seq, origine: 'ecriture' });
  b.etat.temps += 10_000;
}

describe('enregistrerEspece : valeur changée ailleurs', () => {
  it('base ouverte à jour, avant périmé : valeur_changee, aucun envoi', async () => {
    const b = await creerBancEspece();
    const perimee = duree(b.base, 48);
    const premiere = await lancer(b, duree(b.base));
    if (premiere.type !== 'enregistree' || premiere.base === null) throw new Error('préparation');
    const debut = b.claude.journal().length;
    const issue = refusee(await lancer(b, perimee, premiere.base));
    expect(issue).toEqual({
      type: 'refusee',
      code: 'valeur_changee',
      message: MESSAGE_VALEUR_CHANGEE,
    });
    expect(envois(b, debut)).toEqual([]);
  });

  it('même champ changé par un autre onglet : valeur_changee, base relue jointe', async () => {
    const b = await creerBancEspece();
    const ailleurs = await modifierEspece(b.base.octets, duree(b.base, 48));
    await autreOngletEnregistre(b, ailleurs.bytes);
    const issue = refusee(await lancer(b, duree(b.base)));
    expect(issue.code).toBe('valeur_changee');
    expect(issue.message).toBe(MESSAGE_VALEUR_CHANGEE);
    expect(attributsDe(issue.baseRelue!).dureeConservation).toEqual({
      etat: 'renseigne',
      valeur: 48,
    });
    expect((await b.depot.charger()).seq).toBe(issue.baseRelue!.seq);
  });

  it('espèce renommée par un autre onglet : ligne_introuvable, sans demander de relire', async () => {
    const b = await creerBancEspece();
    const renommee = await avecEspeces(b.base.octets, [{ code: 'ZZZ', espece: 'Nova fictiva' }]);
    await autreOngletEnregistre(b, renommee);
    const issue = refusee(await lancer(b, duree(b.base)));
    expect(issue.code).toBe('ligne_introuvable');
    expect(issue.message).toBe(MESSAGE_ESPECE_DEPLACEE);
    expect(issue.message).toContain('plus à cette ligne du classeur');
    expect(issue.message).not.toMatch(/reli/i);
    expect(issue.baseRelue!.seq).toBeGreaterThan(b.base.seq);
  });

  it('autre champ changé par un autre onglet : base_modifiee, rien n’est écrit', async () => {
    const b = await creerBancEspece();
    const ailleurs = await modifierEspece(
      b.base.octets,
      modification(b.base, { seuilMinimal: nombre(42) }),
    );
    await autreOngletEnregistre(b, ailleurs.bytes);
    const issue = refusee(await lancer(b, duree(b.base)));
    expect(issue.code).toBe('base_modifiee');
    expect(issue.message).toBe(MESSAGE_BASE_CHANGEE_ESPECE);
    expect(issue.message).toContain('vérifiez la fiche de l');
    expect(attributsDe(issue.baseRelue!).dureeConservation).toEqual(
      attributsDe(b.base).dureeConservation,
    );
    expect((await b.depot.charger()).seq).toBe(issue.baseRelue!.seq);
  });

  it('autre onglet et relecture impossible : base_modifiee, sans base jointe', async () => {
    const b = await creerBancEspece();
    await autreOngletEnregistre(b, b.base.octets);
    const depot: Depot = {
      ...b.depot,
      charger: async () => ({ ...(await b.depot.charger()), confirmee: false }),
    };
    const issue = refusee(await lancer(b, duree(b.base), b.base, depot));
    expect(issue.code).toBe('base_modifiee');
    expect(issue.baseRelue).toBeUndefined();
  });
});

describe('enregistrerEspece : accusé perdu', () => {
  it.each([
    ['corrigée', 'dureeConservation', nombre(36), { etat: 'renseigne', valeur: 36 }],
    ['vidée', 'famille', null, { etat: 'non_renseigne' }],
  ] as const)('valeur %s et écrite : retrouvée, sans renvoi', async (_nom, cle, apres, lu) => {
    const b = await creerBancEspece();
    b.etat.regle = b.panneUneFois(true);
    const debut = b.claude.journal().length;
    const issue = await lancer(b, modification(b.base, { [cle]: apres }));
    b.etat.regle = null;
    if (issue.type !== 'enregistree' || issue.base === null) throw new Error(issue.type);
    expect(issue.retrouveeApresCoupure).toBe(true);
    expect(issue.base.seq).toBe(b.base.seq + 1);
    expect(attributsDe(issue.base)[cle]).toEqual(lu);
    expect(envois(b, debut).filter((l) => l.startsWith('assets.upload'))).toHaveLength(1);
  });

  it('écriture non faite : injoignable, base relue inchangée', async () => {
    const b = await creerBancEspece();
    b.etat.regle = b.panneUneFois(false);
    const issue = refusee(await lancer(b, duree(b.base)));
    b.etat.regle = null;
    expect(issue.code).toBe('injoignable');
    expect(issue.message).toBe(MESSAGE_NON_ENREGISTRE_ESPECE);
    expect(issue.baseRelue!.seq).toBe(b.base.seq);
    expect(attributsDe(issue.baseRelue!)).toEqual(attributsDe(b.base));
  });

  it.each([
    ['écrite puis relecture en repli', true, { repli: true }],
    ['non écrite puis relecture non confirmée', false, { confirmee: false }],
  ])('%s : incertaine', async (_nom, apresEffet, defaut) => {
    const b = await creerBancEspece();
    b.etat.regle = b.panneUneFois(apresEffet);
    const depot: Depot = {
      ...b.depot,
      charger: async () => ({ ...(await b.depot.charger()), ...defaut }),
    };
    const issue = await lancer(b, duree(b.base), b.base, depot);
    b.etat.regle = null;
    expect(issue).toEqual({ type: 'incertaine', message: MESSAGE_INTERROMPU_ESPECE });
  });

  it('écrite puis réécrite par un autre onglet avant la relecture : incertaine', async () => {
    const b = await creerBancEspece();
    b.etat.regle = b.panneUneFois(true);
    const depot: Depot = {
      ...b.depot,
      charger: async () => {
        b.etat.temps += 10_000;
        const autre = await b.depotAutreOnglet();
        const ecrite = await autre.charger();
        const reecrite = await modifierEspece(ecrite.octets, duree(ecrite, 48));
        await autre.enregistrer(reecrite.bytes, { seqCharge: ecrite.seq, origine: 'ecriture' });
        return b.depot.charger();
      },
    };
    const issue = await lancer(b, duree(b.base), b.base, depot);
    b.etat.regle = null;
    // Notre écriture a eu lieu : l'annoncer comme non enregistrée serait faux.
    expect(issue).toEqual({ type: 'incertaine', message: MESSAGE_INTERROMPU_ESPECE });
  });

  it('écrite puis relecture impossible : incertaine', async () => {
    const b = await creerBancEspece();
    b.etat.regle = b.panneUneFois(true);
    const depot: Depot = {
      ...b.depot,
      charger: async () => {
        throw new Error('relecture impossible');
      },
    };
    const issue = await lancer(b, duree(b.base), b.base, depot);
    b.etat.regle = null;
    expect(issue).toEqual({ type: 'incertaine', message: MESSAGE_INTERROMPU_ESPECE });
  });
});

describe('enregistrerEspece : refus avant tout envoi', () => {
  it('base en repli : base_en_repli', async () => {
    const b = await creerBancEspece();
    const debut = b.claude.journal().length;
    const issue = refusee(await lancer(b, duree(b.base), { ...b.base, repli: true }));
    expect(issue.code).toBe('base_en_repli');
    expect(issue.message).toBe(MESSAGE_BASE_EN_REPLI);
    expect(envois(b, debut)).toEqual([]);
  });

  it('espèce déplacée : ligne_introuvable', async () => {
    const b = await creerBancEspece();
    const debut = b.claude.journal().length;
    const issue = refusee(await lancer(b, { ...duree(b.base), ligne: 99 }));
    expect(issue.code).toBe('ligne_introuvable');
    expect(envois(b, debut)).toEqual([]);
  });
});
