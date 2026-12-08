import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHEMIN_MINI } from '../../tests/fixtures/chemins';
import { serieDuJourLocal } from '../domaine/dates/serie';
import { formaterDate } from '../domaine/fiche/construireFiche';
import type { Sortie } from '../domaine/modele/types';
import type { SaisieSortie } from '../domaine/sorties/controlerSortie';
import { ErreurEcriture, type CodeErreurEcriture } from '../domaine/xlsx/ecriture';
import {
  creerClaudeFactice,
  type ClaudeFactice,
  type OperationFactice,
  type PanneFactice,
} from '../plateforme/factice/creerClaudeFactice';
import { creerDepot } from './depot';
import { MESSAGE_BASE_EN_REPLI } from './erreurs';
import {
  enregistrerSortie,
  MESSAGE_BASE_CHANGEE_SORTIE,
  MESSAGE_DEJA_ANNULEE,
  MESSAGE_INTERROMPU_SORTIE,
  MESSAGE_NON_ANNULABLE,
  MESSAGE_NON_ENREGISTREE,
  MESSAGE_SORTIES_EPUISEES,
  type DemandeSortie,
  type IssueSortie,
} from './enregistrerSortie';
import type { AnnexeLue, BaseChargee, Depot } from './types';

// ajouterLigne réel, sauf si un test force une erreur d'écriture typée.
const forcage = vi.hoisted(() => ({
  erreur: null as { code: string; message: string } | null,
  appels: 0,
}));
vi.mock('../domaine/xlsx/ajouterLigne', async (original) => {
  const reel = await original<typeof import('../domaine/xlsx/ajouterLigne')>();
  const { ErreurEcriture: Erreur } = await import('../domaine/xlsx/ecriture');
  return {
    ...reel,
    ajouterLigne: async (...args: Parameters<typeof reel.ajouterLigne>) => {
      forcage.appels += 1;
      if (forcage.erreur !== null) {
        throw new Erreur(forcage.erreur.code as CodeErreurEcriture, forcage.erreur.message);
      }
      return reel.ajouterLigne(...args);
    },
  };
});

const MAINTENANT = new Date(2026, 11, 7, 9, 0);
const AUJOURDHUI = serieDuJourLocal(MAINTENANT);

type Regle = (op: OperationFactice, n: number, chemin?: string) => PanneFactice | null;

interface Banc {
  claude: ClaudeFactice;
  depot: Depot;
  base: BaseChargee;
  etat: { regle: Regle | null; temps: number };
  depotAutreOnglet(): Promise<Depot>;
}

let mini: Uint8Array;
beforeAll(() => {
  mini = new Uint8Array(readFileSync(CHEMIN_MINI));
});
beforeEach(() => {
  forcage.erreur = null;
  forcage.appels = 0;
});

async function creerBanc(): Promise<Banc> {
  const etat: Banc['etat'] = { regle: null, temps: Date.parse('2026-12-07T09:00:00Z') };
  const claude = creerClaudeFactice({
    maintenant: () => etat.temps,
    pannes: { sur: (op, n, chemin) => etat.regle?.(op, n, chemin) ?? null },
  });
  const db = (await claude.use('db'))!;
  const assets = (await claude.use('assets'))!;
  const absente = async (): Promise<AnnexeLue> => 'absente';
  const fabriquer = (idOnglet: string): Depot =>
    creerDepot({
      db,
      assets,
      lireAssetTexte: (id) => claude.lireTexte(id),
      lireAnnexe: absente,
      horloge: () => MAINTENANT,
      idOnglet,
      attendre: async () => undefined,
    });
  const depot = fabriquer('onglet-A');
  await depot.enregistrer(mini, { seqCharge: null, origine: 'amorcage' });
  const base = await depot.charger();
  return { claude, depot, base, etat, depotAutreOnglet: async () => fabriquer('onglet-B') };
}

const saisie = (b: Banc, extra: Partial<SaisieSortie> = {}): SaisieSortie => ({
  numeroLot: '252401',
  dateSerie: AUJOURDHUI,
  poidsTexte: '12,5',
  destination: b.base.classeur.listes.destinations[0]!,
  destinationHorsListeConfirmee: false,
  remarque: '',
  ...extra,
});

const lancer = (b: Banc, demande: DemandeSortie, base: BaseChargee = b.base) =>
  enregistrerSortie(demande, { depot: b.depot, base, horloge: () => MAINTENANT });

type Enregistree = Extract<IssueSortie, { type: 'enregistree' }>;
function attendueOuNull(i: IssueSortie): Enregistree {
  if (i.type !== 'enregistree') {
    throw new Error('issue inattendue : ' + (i.type === 'refusee' ? i.message : i.type));
  }
  return i;
}
// Cas courant : sortie enregistrée et base relue (base non nulle).
function attendue(i: IssueSortie): Enregistree & { base: BaseChargee } {
  const e = attendueOuNull(i);
  if (e.base === null) throw new Error('base relue absente');
  return { ...e, base: e.base };
}
function refusee(i: IssueSortie): Extract<IssueSortie, { type: 'refusee' }> {
  if (i.type !== 'refusee') throw new Error('issue inattendue : ' + i.type);
  return i;
}

const sortieDe = (base: BaseChargee, ligne: number): Sortie | undefined =>
  base.classeur.sorties.find((s) => s.ligne === ligne);

describe('enregistrerSortie : sortie', () => {
  it('écrit la première ligne libre et avance le pointeur d’un seq', async () => {
    const b = await creerBanc();
    const issue = attendue(await lancer(b, { type: 'sortie', saisie: saisie(b) }));
    expect(issue.ligne).toBe(6);
    expect(issue.rectification).toBe(false);
    expect(issue.retrouveeApresCoupure).toBe(false);
    expect(issue.base.seq).toBe(b.base.seq + 1);
    const s = sortieDe(issue.base, 6)!;
    expect(s.numeroLot).toBe('252401');
    expect(s.poidsFourniG).toBe(12.5);
    expect(s.dateSortie).toBe(AUJOURDHUI);
    expect(s.destination).toBe(b.base.classeur.listes.destinations[0]);
  });

  it('stock insuffisant : refus de contrôle, pointeur inchangé', async () => {
    const b = await creerBanc();
    const issue = refusee(
      await lancer(b, { type: 'sortie', saisie: saisie(b, { poidsTexte: '80' }) }),
    );
    expect(issue.code).toBe('controle');
    expect(issue.message).toBe('Stock insuffisant : il reste 70 g.');
    expect(issue.problemes?.length).toBeGreaterThan(0);
    expect((await b.depot.charger()).seq).toBe(b.base.seq);
  });

  it('numéro porté par deux lots : refusé au contrôle', async () => {
    const b = await creerBanc();
    const issue = refusee(
      await lancer(b, { type: 'sortie', saisie: saisie(b, { numeroLot: '250101' }) }),
    );
    expect(issue.code).toBe('controle');
    expect(issue.message.length).toBeGreaterThan(0);
  });

  it('le contrôle porte sur la base à jour reçue, pas sur un état antérieur', async () => {
    const b = await creerBanc();
    attendue(await lancer(b, { type: 'sortie', saisie: saisie(b, { poidsTexte: '60' }) }));
    // Même base périmée : le dépôt refuse (base modifiée), jamais d'écriture sur l'ancien stock.
    const issue = refusee(
      await lancer(b, { type: 'sortie', saisie: saisie(b, { poidsTexte: '60' }) }),
    );
    expect(issue.code).toBe('base_modifiee');
    expect(issue.message).toBe(MESSAGE_BASE_CHANGEE_SORTIE);
    expect(issue.baseRelue!.seq).toBeGreaterThan(b.base.seq);
    // Sur la base relue, le stock restant (10 g) refuse la même demande.
    const apres = refusee(
      await lancer(b, { type: 'sortie', saisie: saisie(b, { poidsTexte: '60' }) }, issue.baseRelue),
    );
    expect(apres.code).toBe('controle');
  });
});

describe('enregistrerSortie : annulation', () => {
  it('écrit une rectification opposée, datée du jour', async () => {
    const b = await creerBanc();
    const issue = attendue(await lancer(b, { type: 'annulation', ligneSortie: 2 }));
    expect(issue.rectification).toBe(true);
    expect(issue.ligne).toBe(6);
    const s = sortieDe(issue.base, 6)!;
    expect(s.numeroLot).toBe('265301');
    expect(s.poidsFourniG).toBe(-20);
    expect(s.remarques).toBe('Annule la sortie du ' + formaterDate(46100));
    expect(s.dateSortie).toBe(AUJOURDHUI);
  });

  it('une seconde annulation de la même sortie est refusée', async () => {
    const b = await creerBanc();
    const premiere = attendue(await lancer(b, { type: 'annulation', ligneSortie: 2 }));
    const issue = refusee(await lancer(b, { type: 'annulation', ligneSortie: 2 }, premiere.base));
    expect(issue.code).toBe('deja_annulee');
    expect(issue.message).toBe(MESSAGE_DEJA_ANNULEE);
  });

  it('une ligne négative n’est pas annulable ; une ligne absente est introuvable', async () => {
    const b = await creerBanc();
    const neg = refusee(await lancer(b, { type: 'annulation', ligneSortie: 4 }));
    expect(neg.code).toBe('non_annulable');
    expect(neg.message).toBe(MESSAGE_NON_ANNULABLE);
    const absente = refusee(await lancer(b, { type: 'annulation', ligneSortie: 99 }));
    expect(absente.code).toBe('sortie_introuvable');
  });

  it('numéro en double : l’annulation passe (la rectification compense la ligne comptée)', async () => {
    const b = await creerBanc();
    const issue = attendue(await lancer(b, { type: 'annulation', ligneSortie: 3 }));
    expect(sortieDe(issue.base, 6)!.poidsFourniG).toBe(-15.5);
  });

  it('jamais bloquée par le stock, même quand le restant est déjà négatif', async () => {
    const b = await creerBanc();
    const enorme: Sortie = {
      ligne: 99,
      numeroLot: '252401',
      dateSortie: 46100,
      poidsFourniG: 500,
      destination: null,
      remarques: null,
    };
    const base: BaseChargee = {
      ...b.base,
      classeur: { ...b.base.classeur, sorties: [...b.base.classeur.sorties, enorme] },
    };
    const issue = attendue(await lancer(b, { type: 'annulation', ligneSortie: 99 }, base));
    expect(sortieDe(issue.base, 6)!.poidsFourniG).toBe(-500);
  });
});

describe('enregistrerSortie : lignes épuisées et erreurs d’écriture', () => {
  it('sans ligne libre : refus sans appeler ajouterLigne', async () => {
    const b = await creerBanc();
    const base: BaseChargee = {
      ...b.base,
      classeur: {
        ...b.base.classeur,
        premiereLigneLibre: { ...b.base.classeur.premiereLigneLibre, sorties: null },
      },
    };
    const issue = refusee(await lancer(b, { type: 'sortie', saisie: saisie(b) }, base));
    expect(issue.code).toBe('lignes_epuisees');
    expect(issue.message).toBe(MESSAGE_SORTIES_EPUISEES);
    expect(forcage.appels).toBe(0);
  });

  it('ErreurEcriture lignes_epuisees : même refus', async () => {
    const b = await creerBanc();
    forcage.erreur = { code: 'lignes_epuisees', message: 'x' };
    const issue = refusee(await lancer(b, { type: 'sortie', saisie: saisie(b) }));
    expect(issue.code).toBe('lignes_epuisees');
    expect(issue.message).toBe(MESSAGE_SORTIES_EPUISEES);
  });

  it('ErreurEcriture relecture : code relecture', async () => {
    const b = await creerBanc();
    forcage.erreur = { code: 'relecture', message: 'relecture ratée' };
    const issue = refusee(await lancer(b, { type: 'sortie', saisie: saisie(b) }));
    expect(issue.code).toBe('relecture');
    expect(ErreurEcriture).toBeDefined();
  });

  it('un autre onglet a enregistré d’abord : base_modifiee avec la base relue', async () => {
    const b = await creerBanc();
    b.etat.temps += 10_000; // bail de l'amorçage échu
    const autre = await b.depotAutreOnglet();
    await autre.enregistrer(b.base.octets, { seqCharge: b.base.seq, origine: 'ecriture' });
    b.etat.temps += 10_000; // bail de l'autre onglet échu
    const issue = refusee(await lancer(b, { type: 'sortie', saisie: saisie(b) }));
    expect(issue.code).toBe('base_modifiee');
    expect(issue.message).toBe(MESSAGE_BASE_CHANGEE_SORTIE);
    expect(issue.baseRelue!.seq).toBeGreaterThan(b.base.seq);
  });
});

describe('enregistrerSortie : accusé perdu', () => {
  const panneUneFois = (apresEffet: boolean): Regle => {
    let faite = false;
    return (op, _n, c) => {
      if (!faite && op === 'db.set' && c === 'base/pointeur') {
        faite = true;
        return { code: 'unavailable', apresEffet };
      }
      return null;
    };
  };

  it('accusé perdu après l’écriture du pointeur : ligne retrouvée, aucun doublon', async () => {
    const b = await creerBanc();
    b.etat.regle = panneUneFois(true);
    const issue = attendue(
      await lancer(b, { type: 'sortie', saisie: saisie(b, { remarque: 'Test' }) }),
    );
    b.etat.regle = null;
    expect(issue.retrouveeApresCoupure).toBe(true);
    expect(issue.ligne).toBe(6);
    const s = sortieDe(issue.base, 6)!;
    expect(s).toMatchObject({
      numeroLot: '252401',
      dateSortie: AUJOURDHUI,
      poidsFourniG: 12.5,
      remarques: 'Test',
    });
    const relue = await b.depot.charger();
    expect(relue.seq).toBe(b.base.seq + 1);
    expect(relue.classeur.sorties.length).toBe(b.base.classeur.sorties.length + 1);
  });

  it('panne avant l’écriture du pointeur : refus injoignable, base relue au même seq', async () => {
    const b = await creerBanc();
    b.etat.regle = panneUneFois(false);
    const issue = refusee(await lancer(b, { type: 'sortie', saisie: saisie(b) }));
    b.etat.regle = null;
    expect(issue.code).toBe('injoignable');
    expect(issue.message).toBe(MESSAGE_NON_ENREGISTREE);
    expect(issue.baseRelue!.seq).toBe(b.base.seq);
    expect(issue.baseRelue!.classeur.sorties.length).toBe(b.base.classeur.sorties.length);
  });

  it('panne après l’écriture du pointeur puis relecture ratée : enregistrée, base à relire (D-03)', async () => {
    const b = await creerBanc();
    let coupe = false;
    b.etat.regle = (op, _n, c) => {
      if (coupe) return { code: 'unavailable' };
      if (op === 'db.set' && c === 'base/pointeur') coupe = true;
      return null;
    };
    const issue = await lancer(b, { type: 'sortie', saisie: saisie(b) });
    b.etat.regle = null;
    expect(attendueOuNull(issue).base).toBeNull();
  });

  it('accusé perdu d’une annulation : rectification retrouvée', async () => {
    const b = await creerBanc();
    b.etat.regle = panneUneFois(true);
    const issue = attendue(await lancer(b, { type: 'annulation', ligneSortie: 2 }));
    b.etat.regle = null;
    expect(issue.retrouveeApresCoupure).toBe(true);
    expect(issue.rectification).toBe(true);
    const s = sortieDe(issue.base, 6)!;
    expect(s.poidsFourniG).toBe(-20);
    expect(s.remarques).toBe('Annule la sortie du ' + formaterDate(46100));
    expect((await b.depot.charger()).classeur.sorties.length).toBe(
      b.base.classeur.sorties.length + 1,
    );
  });
});

describe('enregistrerSortie : base en repli et issues certaines ou incertaines (04.1-05)', () => {
  const enRepli = (b: BaseChargee): BaseChargee => ({ ...b, repli: true });
  const depotRelisantEnRepli = (b: Banc): Depot => ({
    ...b.depot,
    charger: async () => enRepli(await b.depot.charger()),
  });

  it('base en repli : refus base_en_repli, aucun upload', async () => {
    const b = await creerBanc();
    const avant = b.claude.journal().length;
    const issue = refusee(await lancer(b, { type: 'sortie', saisie: saisie(b) }, enRepli(b.base)));
    expect(issue.code).toBe('base_en_repli');
    expect(issue.message).toBe(MESSAGE_BASE_EN_REPLI);
    expect(
      b.claude
        .journal()
        .slice(avant)
        .some((l) => l.startsWith('assets.upload')),
    ).toBe(false);
  });

  it('panne avant set : refus injoignable sans relecture ni baseRelue', async () => {
    const b = await creerBanc();
    b.etat.regle = (op) => (op === 'assets.upload' ? { code: 'unavailable' } : null);
    const avant = b.claude.journal().length;
    const issue = refusee(await lancer(b, { type: 'sortie', saisie: saisie(b) }));
    b.etat.regle = null;
    expect(issue.code).toBe('injoignable');
    expect(issue.message).toBe(MESSAGE_NON_ENREGISTREE);
    expect(issue.baseRelue).toBeUndefined();
    const journal = b.claude.journal().slice(avant);
    const dernierUpload = journal.map((l) => l.startsWith('assets.upload')).lastIndexOf(true);
    expect(dernierUpload).toBeGreaterThanOrEqual(0);
    expect(journal.slice(dernierUpload + 1).some((l) => l.startsWith('db.get'))).toBe(false);
  });

  it('accusé perdu puis relecture en repli : issue incertaine', async () => {
    const b = await creerBanc();
    let faite = false;
    b.etat.regle = (op, _n, c) => {
      if (!faite && op === 'db.set' && c === 'base/pointeur') {
        faite = true;
        return { code: 'unavailable', apresEffet: true };
      }
      return null;
    };
    const issue = await enregistrerSortie(
      { type: 'sortie', saisie: saisie(b) },
      { depot: depotRelisantEnRepli(b), base: b.base, horloge: () => MAINTENANT },
    );
    b.etat.regle = null;
    expect(issue).toEqual({ type: 'incertaine', message: MESSAGE_INTERROMPU_SORTIE });
  });

  it('base_modifiee puis relecture en repli : refus sans baseRelue', async () => {
    const b = await creerBanc();
    b.etat.temps += 10_000;
    const autre = await b.depotAutreOnglet();
    await autre.enregistrer(b.base.octets, { seqCharge: b.base.seq, origine: 'ecriture' });
    b.etat.temps += 10_000;
    const issue = refusee(
      await enregistrerSortie(
        { type: 'sortie', saisie: saisie(b) },
        { depot: depotRelisantEnRepli(b), base: b.base, horloge: () => MAINTENANT },
      ),
    );
    expect(issue.code).toBe('base_modifiee');
    expect(issue.baseRelue).toBeUndefined();
  });

  it('succès puis relecture en échec ou en repli : enregistrée avec base null', async () => {
    const b = await creerBanc();
    const issue = attendueOuNull(
      await enregistrerSortie(
        { type: 'sortie', saisie: saisie(b) },
        { depot: depotRelisantEnRepli(b), base: b.base, horloge: () => MAINTENANT },
      ),
    );
    expect(issue.base).toBeNull();
    expect(issue.retrouveeApresCoupure).toBe(false);
  });
});

describe('enregistrerSortie : relecture non confirmée (D-02, 04.2)', () => {
  const nonConfirmee = (b: Banc): Depot => ({
    ...b.depot,
    charger: async () => ({ ...(await b.depot.charger()), confirmee: false }),
  });

  it('accusé perdu puis relecture non confirmée : incertaine, jamais « non écrite »', async () => {
    const b = await creerBanc();
    let faite = false;
    b.etat.regle = (op, _n, c) => {
      if (!faite && op === 'db.set' && c === 'base/pointeur') {
        faite = true;
        return { code: 'unavailable', apresEffet: false };
      }
      return null;
    };
    const issue = await enregistrerSortie(
      { type: 'sortie', saisie: saisie(b) },
      { depot: nonConfirmee(b), base: b.base, horloge: () => MAINTENANT },
    );
    b.etat.regle = null;
    expect(issue).toEqual({ type: 'incertaine', message: MESSAGE_INTERROMPU_SORTIE });
  });

  it('base_modifiee puis relecture non confirmée : refus sans baseRelue', async () => {
    const b = await creerBanc();
    b.etat.temps += 10_000;
    const autre = await b.depotAutreOnglet();
    await autre.enregistrer(b.base.octets, { seqCharge: b.base.seq, origine: 'ecriture' });
    b.etat.temps += 10_000;
    const issue = refusee(
      await enregistrerSortie(
        { type: 'sortie', saisie: saisie(b) },
        { depot: nonConfirmee(b), base: b.base, horloge: () => MAINTENANT },
      ),
    );
    expect(issue.code).toBe('base_modifiee');
    expect(issue.baseRelue).toBeUndefined();
  });

  it('succès puis relecture non confirmée : enregistrée avec base null', async () => {
    const b = await creerBanc();
    const issue = attendueOuNull(
      await enregistrerSortie(
        { type: 'sortie', saisie: saisie(b) },
        { depot: nonConfirmee(b), base: b.base, horloge: () => MAINTENANT },
      ),
    );
    expect(issue.base).toBeNull();
  });
});
