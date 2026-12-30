import { beforeEach, describe, expect, it, vi } from 'vitest';
import { miniV2Signee } from '../../tests/fixtures/baseV2';
import { serieDuJourLocal } from '../domaine/dates/serie';
import { formaterDate } from '../domaine/dates/formater';
import type { ValeurCellule } from '../domaine/modele/types';
import type { MouvementV2 } from '../domaine/modele/typesV2';
import { MESSAGES_MOUVEMENT, type SaisieMouvement } from '../domaine/mouvements/controlerMouvement';
import { calculerVue, type LotCalcule } from '../domaine/stock/vueLots';
import { ajouterLignes } from '../domaine/xlsx/ajouterLignes';
import type { CodeErreurEcriture } from '../domaine/xlsx/cellules';
import {
  creerClaudeFactice,
  type ClaudeFactice,
  type OperationFactice,
  type PanneFactice,
} from '../plateforme/factice/creerClaudeFactice';
import { creerDepot } from './depot';
import { MESSAGE_BASE_EN_REPLI } from './erreurs';
import {
  enregistrerMouvement,
  MESSAGE_BASE_CHANGEE_MOUVEMENT,
  MESSAGE_DEJA_ANNULE,
  MESSAGE_INTERROMPU_MOUVEMENT,
  MESSAGE_MOUVEMENT_DEPLACE,
  MESSAGE_MOUVEMENTS_EPUISES,
  MESSAGE_NON_ANNULABLE,
  MESSAGE_NON_ENREGISTRE,
  type DemandeMouvement,
  type IssueMouvement,
} from './enregistrerMouvement';
import type { AnnexeLue, BaseChargee, Depot } from './types';

// ajouterLignes réel, sauf si un test force une erreur d'écriture typée.
const forcage = vi.hoisted(() => ({
  erreur: null as { code: string; message: string } | null,
  appels: 0,
}));
vi.mock('../domaine/xlsx/ajouterLignes', async (original) => {
  const reel = await original<typeof import('../domaine/xlsx/ajouterLignes')>();
  const { ErreurEcriture: Erreur } = await import('../domaine/xlsx/cellules');
  return {
    ...reel,
    ajouterLignes: async (...args: Parameters<typeof reel.ajouterLignes>) => {
      forcage.appels += 1;
      if (forcage.erreur !== null) {
        throw new Erreur(forcage.erreur.code as CodeErreurEcriture, forcage.erreur.message);
      }
      return reel.ajouterLignes(...args);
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

beforeEach(() => {
  forcage.erreur = null;
  forcage.appels = 0;
});

async function creerBanc(octets?: Uint8Array): Promise<Banc> {
  const amorce = octets ?? (await miniV2Signee());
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
  await depot.enregistrer(amorce, { seqCharge: null, origine: 'amorcage' });
  const base = await depot.charger();
  return { claude, depot, base, etat, depotAutreOnglet: async () => fabriquer('onglet-B') };
}

const v2 = (b: BaseChargee) => b.classeurV2!;
const vueDe = (b: BaseChargee) => calculerVue(v2(b));

/** Premier lot de la famille donnée, d'identifiant unique et de restant suffisant. */
function lotDe(b: BaseChargee, famille: LotCalcule['famille'], minG = 50): LotCalcule {
  const l = vueDe(b).lots.find(
    (x) =>
      x.famille === famille &&
      !x.identifiantEnDouble &&
      (famille !== 'disponible' || (x.restantG ?? 0) >= minG),
  );
  if (l === undefined) throw new Error('lot de test introuvable : ' + famille);
  return l;
}

const saisie = (
  b: BaseChargee,
  lot: string,
  extra: Partial<SaisieMouvement> = {},
): SaisieMouvement => ({
  lot,
  type: 'sortie chantier',
  dateSerie: AUJOURDHUI,
  masseTexte: '12,5',
  destination: v2(b).listes.destinations[0]!,
  destinationHorsListeConfirmee: false,
  sens: 'en moins',
  motif: '',
  brut: false,
  remarque: '',
  ...extra,
});

const lancer = (b: Banc, demande: DemandeMouvement, base: BaseChargee = b.base) =>
  enregistrerMouvement(demande, { depot: b.depot, base, horloge: () => MAINTENANT });
const sortie = (b: Banc, extra: Partial<SaisieMouvement> = {}, base: BaseChargee = b.base) =>
  ({
    type: 'mouvement',
    saisie: saisie(base, lotDe(base, 'disponible').lot.identifiant, extra),
  }) satisfies DemandeMouvement;

type Enregistree = Extract<IssueMouvement, { type: 'enregistree' }>;
function attendueOuNull(i: IssueMouvement): Enregistree {
  if (i.type !== 'enregistree') {
    throw new Error('issue inattendue : ' + (i.type === 'refusee' ? i.message : i.type));
  }
  return i;
}
function attendue(i: IssueMouvement): Enregistree & { base: BaseChargee } {
  const e = attendueOuNull(i);
  if (e.base === null) throw new Error('base relue absente');
  return { ...e, base: e.base };
}
function refusee(i: IssueMouvement): Extract<IssueMouvement, { type: 'refusee' }> {
  if (i.type !== 'refusee') throw new Error('issue inattendue : ' + i.type);
  return i;
}

const mouvementDe = (b: BaseChargee, ligne: number): MouvementV2 | undefined =>
  v2(b).mouvements.find((m) => m.ligne === ligne);
/** Demande d'annulation du mouvement tel qu'il est affiché dans cette base. */
const annulationDe = (affichee: BaseChargee, ligne: number): DemandeMouvement => ({
  type: 'annulation',
  mouvement: mouvementDe(affichee, ligne)!,
});
const libre = (b: BaseChargee): number => v2(b).premiereLigneLibre.TabMouvements!;

describe('enregistrerMouvement : mouvement typé', () => {
  it('écrit la première ligne libre et avance le pointeur d’un seq', async () => {
    const b = await creerBanc();
    const demande = sortie(b);
    const issue = attendue(await lancer(b, demande));
    expect(issue.ligne).toBe(libre(b.base));
    expect(issue.annulation).toBe(false);
    expect(issue.retrouveeApresCoupure).toBe(false);
    expect(issue.typeMouvement).toBe('sortie chantier');
    expect(issue.masseG).toBe(12.5);
    expect(issue.identifiant).toBe(demande.saisie.lot);
    expect(issue.base.seq).toBe(b.base.seq + 1);
    const m = mouvementDe(issue.base, issue.ligne)!;
    expect(m.identifiant).toBe(demande.saisie.lot);
    expect(m.date).toBe(AUJOURDHUI);
    expect(m.typeMouvement).toBe('sortie chantier');
    expect(m.porteSur).toBe('trié');
    expect(m.masseG).toBe(12.5);
    expect(m.destination).toBe(v2(b.base).listes.destinations[0]);
  });

  it('mouvement identique : refusé sans confirmation, enregistré une seconde fois après confirmation (07.1 D-03)', async () => {
    const b = await creerBanc();
    const premiere = attendue(await lancer(b, sortie(b)));
    const en = (extra: Partial<SaisieMouvement>) => sortie(b, extra, premiere.base);
    const refus = refusee(await lancer(b, en({}), premiere.base));
    expect(refus.code).toBe('controle');
    expect(refus.message).toBe(MESSAGES_MOUVEMENT.enDouble);
    const seconde = attendue(await lancer(b, en({ doublonConfirme: true }), premiere.base));
    const lignes = v2(seconde.base).mouvements.filter(
      (m) => m.identifiant === premiere.identifiant && m.masseG === 12.5,
    );
    expect(lignes.length).toBe(2);
  });

  it('stock insuffisant : refus de contrôle avec message et problèmes, pointeur inchangé', async () => {
    const b = await creerBanc();
    const lot = lotDe(b.base, 'disponible');
    const issue = refusee(
      await lancer(b, {
        type: 'mouvement',
        saisie: saisie(b.base, lot.lot.identifiant, { masseTexte: '999999' }),
      }),
    );
    expect(issue.code).toBe('controle');
    expect(issue.message).toContain('Stock insuffisant');
    expect(issue.problemes?.length).toBeGreaterThan(0);
    expect((await b.depot.charger()).seq).toBe(b.base.seq);
    expect(forcage.appels).toBe(0);
  });

  it('lot À trier sans brut : refus ; avec brut : écrit avec Porte sur brut', async () => {
    const b = await creerBanc();
    const lot = lotDe(b.base, 'a_trier');
    const refus = refusee(
      await lancer(b, { type: 'mouvement', saisie: saisie(b.base, lot.lot.identifiant) }),
    );
    expect(refus.code).toBe('controle');
    expect(refus.message).toContain('pas encore trié');
    const issue = attendue(
      await lancer(b, {
        type: 'mouvement',
        saisie: saisie(b.base, lot.lot.identifiant, { brut: true, masseTexte: '1' }),
      }),
    );
    expect(mouvementDe(issue.base, issue.ligne)!.porteSur).toBe('brut');
  });

  it('lot clôturé : refus de contrôle', async () => {
    const b = await creerBanc();
    const lot = lotDe(b.base, 'cloture');
    const issue = refusee(
      await lancer(b, { type: 'mouvement', saisie: saisie(b.base, lot.lot.identifiant) }),
    );
    expect(issue.code).toBe('controle');
    expect(issue.message.length).toBeGreaterThan(0);
    expect((await b.depot.charger()).seq).toBe(b.base.seq);
  });

  it('le contrôle porte sur la base à jour reçue, pas sur un état antérieur', async () => {
    const b = await creerBanc();
    const lot = lotDe(b.base, 'disponible');
    const tout = String(lot.restantG);
    const demande: DemandeMouvement = {
      type: 'mouvement',
      saisie: saisie(b.base, lot.lot.identifiant, { masseTexte: tout.replace('.', ',') }),
    };
    attendue(await lancer(b, demande));
    // Même base périmée : le dépôt refuse (base modifiée), jamais d'écriture sur l'ancien stock.
    const issue = refusee(await lancer(b, demande));
    expect(issue.code).toBe('base_modifiee');
    expect(issue.message).toBe(MESSAGE_BASE_CHANGEE_MOUVEMENT);
    expect(issue.baseRelue!.seq).toBeGreaterThan(b.base.seq);
    // Sur la base relue, le lot est épuisé : la même demande est refusée au contrôle.
    const apres = refusee(await lancer(b, demande, issue.baseRelue));
    expect(apres.code).toBe('controle');
  });
});

describe('enregistrerMouvement : annulation', () => {
  /** Écrit une sortie chantier et rend la base relue et la ligne écrite. */
  async function avecSortie(b: Banc, extra: Partial<SaisieMouvement> = {}) {
    const issue = attendue(await lancer(b, sortie(b, extra)));
    return { base: issue.base, ligne: issue.ligne, id: issue.identifiant };
  }

  it('écrit une ligne de masse opposée, datée du jour, avec la remarque d’annulation', async () => {
    const b = await creerBanc();
    const s = await avecSortie(b);
    const issue = attendue(await lancer(b, annulationDe(s.base, s.ligne), s.base));
    expect(issue.annulation).toBe(true);
    expect(issue.masseG).toBe(-12.5);
    const m = mouvementDe(issue.base, issue.ligne)!;
    expect(m.identifiant).toBe(s.id);
    expect(m.masseG).toBe(-12.5);
    expect(m.date).toBe(AUJOURDHUI);
    expect(m.remarques).toBe('Annule le mouvement du ' + formaterDate(AUJOURDHUI));
  });

  it('une seconde annulation de la même ligne est refusée', async () => {
    const b = await creerBanc();
    const s = await avecSortie(b);
    const premiere = attendue(await lancer(b, annulationDe(s.base, s.ligne), s.base));
    const issue = refusee(await lancer(b, annulationDe(s.base, s.ligne), premiere.base));
    expect(issue.code).toBe('deja_annulee');
    expect(issue.message).toBe(MESSAGE_DEJA_ANNULE);
  });

  it('une ligne négative et un ajustement ne sont pas annulables ; une ligne absente est introuvable', async () => {
    const b = await creerBanc();
    const s = await avecSortie(b);
    const annul = attendue(await lancer(b, annulationDe(s.base, s.ligne), s.base));
    const neg = refusee(await lancer(b, annulationDe(annul.base, annul.ligne), annul.base));
    expect(neg.code).toBe('non_annulable');
    expect(neg.message).toBe(MESSAGE_NON_ANNULABLE);

    const lot = lotDe(annul.base, 'disponible');
    const ajust = attendue(
      await lancer(
        b,
        {
          type: 'mouvement',
          saisie: saisie(annul.base, lot.lot.identifiant, {
            type: "ajustement d'inventaire",
            masseTexte: '1',
            motif: v2(annul.base).listes.motifs[0] ?? 'Erreur de pesée',
            destination: '',
          }),
        },
        annul.base,
      ),
    );
    const refusAjust = refusee(await lancer(b, annulationDe(ajust.base, ajust.ligne), ajust.base));
    expect(refusAjust.code).toBe('non_annulable');

    const absente = refusee(
      await lancer(b, {
        type: 'annulation',
        mouvement: { ...mouvementDe(s.base, s.ligne)!, ligne: 99999 },
      }),
    );
    expect(absente.code).toBe('mouvement_introuvable');
    expect(absente.message).toBe(MESSAGE_MOUVEMENT_DEPLACE);
  });

  it('jamais bloquée par le stock, même quand le restant est négatif', async () => {
    const b = await creerBanc();
    const lot = lotDe(b.base, 'disponible');
    const enorme = await ajouterLignes(b.base.octets, [
      {
        table: 'TabMouvements',
        valeurs: {
          Identifiant: { type: 'texte', valeur: lot.lot.identifiant },
          Date: { type: 'date', serie: AUJOURDHUI },
          'Type de mouvement': { type: 'texte', valeur: 'sortie chantier' },
          'Porte sur': { type: 'texte', valeur: 'trié' },
          'Masse (g)': { type: 'nombre', valeur: 999_999 },
        } satisfies Record<string, ValeurCellule>,
      },
    ]);
    const bb = await creerBanc(enorme.bytes);
    const ligne = enorme.lignes.TabMouvements[0]!;
    const issue = attendue(await lancer(bb, annulationDe(bb.base, ligne)));
    expect(mouvementDe(issue.base, issue.ligne)!.masseG).toBe(-999_999);
  });

  it('une rectification migrée du cycle 1 rend sa sortie annulée', async () => {
    const b = await creerBanc();
    const lot = lotDe(b.base, 'disponible');
    const id: ValeurCellule = { type: 'texte', valeur: lot.lot.identifiant };
    const base = {
      Identifiant: id,
      'Type de mouvement': { type: 'texte', valeur: 'sortie chantier' },
      'Porte sur': { type: 'texte', valeur: 'trié' },
    } satisfies Record<string, ValeurCellule>;
    const r = await ajouterLignes(b.base.octets, [
      {
        table: 'TabMouvements',
        valeurs: {
          ...base,
          Date: { type: 'date', serie: 46000 },
          'Masse (g)': { type: 'nombre', valeur: 5 },
        },
      },
      {
        table: 'TabMouvements',
        valeurs: {
          ...base,
          Date: { type: 'date', serie: 46001 },
          'Masse (g)': { type: 'nombre', valeur: -5 },
          Remarques: { type: 'texte', valeur: 'Annule la sortie du ' + formaterDate(46000) },
        },
      },
    ]);
    const bb = await creerBanc(r.bytes);
    const issue = refusee(await lancer(bb, annulationDe(bb.base, r.lignes.TabMouvements[0]!)));
    expect(issue.code).toBe('deja_annulee');
  });
});

describe('enregistrerMouvement : lignes épuisées et erreurs d’écriture', () => {
  it('sans ligne libre : refus sans appeler ajouterLignes', async () => {
    const b = await creerBanc();
    const base: BaseChargee = {
      ...b.base,
      classeurV2: {
        ...v2(b.base),
        premiereLigneLibre: { ...v2(b.base).premiereLigneLibre, TabMouvements: null },
      },
    };
    const issue = refusee(await lancer(b, sortie(b), base));
    expect(issue.code).toBe('lignes_epuisees');
    expect(issue.message).toBe(MESSAGE_MOUVEMENTS_EPUISES);
    expect(forcage.appels).toBe(0);
  });

  it('ErreurEcriture lignes_epuisees : même refus', async () => {
    const b = await creerBanc();
    forcage.erreur = { code: 'lignes_epuisees', message: 'x' };
    const issue = refusee(await lancer(b, sortie(b)));
    expect(issue.code).toBe('lignes_epuisees');
    expect(issue.message).toBe(MESSAGE_MOUVEMENTS_EPUISES);
  });

  it.each(['cellule_non_vide', 'colonne_formule', 'integrite', 'relecture'] as const)(
    'ErreurEcriture %s : code repris',
    async (code) => {
      const b = await creerBanc();
      forcage.erreur = { code, message: 'panne ' + code };
      const issue = refusee(await lancer(b, sortie(b)));
      expect(issue.code).toBe(code);
      expect(issue.message).toBe('panne ' + code);
    },
  );

  it('autre ErreurEcriture : refus de contrôle', async () => {
    const b = await creerBanc();
    forcage.erreur = { code: 'valeur_invalide', message: 'valeur refusée' };
    const issue = refusee(await lancer(b, sortie(b)));
    expect(issue.code).toBe('controle');
  });

  it('un autre onglet a enregistré d’abord : base_modifiee avec la base relue', async () => {
    const b = await creerBanc();
    b.etat.temps += 10_000; // bail de l'amorçage échu
    const autre = await b.depotAutreOnglet();
    await autre.enregistrer(b.base.octets, { seqCharge: b.base.seq, origine: 'ecriture' });
    b.etat.temps += 10_000; // bail de l'autre onglet échu
    const issue = refusee(await lancer(b, sortie(b)));
    expect(issue.code).toBe('base_modifiee');
    expect(issue.message).toBe(MESSAGE_BASE_CHANGEE_MOUVEMENT);
    expect(issue.baseRelue!.seq).toBeGreaterThan(b.base.seq);
  });
});

describe('enregistrerMouvement : accusé perdu', () => {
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
    const issue = attendue(await lancer(b, sortie(b, { remarque: 'Test' })));
    b.etat.regle = null;
    expect(issue.retrouveeApresCoupure).toBe(true);
    expect(issue.ligne).toBe(libre(b.base));
    expect(mouvementDe(issue.base, issue.ligne)).toMatchObject({
      date: AUJOURDHUI,
      masseG: 12.5,
      remarques: 'Test',
    });
    const relue = await b.depot.charger();
    expect(relue.seq).toBe(b.base.seq + 1);
    expect(v2(relue).mouvements.length).toBe(v2(b.base).mouvements.length + 1);
  });

  it('remarque collée depuis Word (U+000B) : retrouvée après coupure, une seule ligne', async () => {
    const b = await creerBanc();
    b.etat.regle = panneUneFois(true);
    const issue = attendue(await lancer(b, sortie(b, { remarque: 'collé\u000bdepuis Word' })));
    b.etat.regle = null;
    expect(issue.retrouveeApresCoupure).toBe(true);
    expect(mouvementDe(issue.base, issue.ligne)!.remarques).toBe('collédepuis Word');
    const relue = await b.depot.charger();
    expect(v2(relue).mouvements.length).toBe(v2(b.base).mouvements.length + 1);
  });

  it('panne avant l’écriture du pointeur : refus injoignable, base relue au même seq', async () => {
    const b = await creerBanc();
    b.etat.regle = panneUneFois(false);
    const issue = refusee(await lancer(b, sortie(b)));
    b.etat.regle = null;
    expect(issue.code).toBe('injoignable');
    expect(issue.message).toBe(MESSAGE_NON_ENREGISTRE);
    expect(issue.baseRelue!.seq).toBe(b.base.seq);
    expect(v2(issue.baseRelue!).mouvements.length).toBe(v2(b.base).mouvements.length);
  });

  it('panne après l’écriture du pointeur puis relecture ratée : enregistrée, base à relire (D-03)', async () => {
    const b = await creerBanc();
    let coupe = false;
    b.etat.regle = (op, _n, c) => {
      if (coupe) return { code: 'unavailable' };
      if (op === 'db.set' && c === 'base/pointeur') coupe = true;
      return null;
    };
    const issue = await lancer(b, sortie(b));
    b.etat.regle = null;
    expect(attendueOuNull(issue).base).toBeNull();
  });

  it('accusé perdu d’une annulation : ligne retrouvée, aucun doublon', async () => {
    const b = await creerBanc();
    const s = attendue(await lancer(b, sortie(b)));
    b.etat.regle = panneUneFois(true);
    const issue = attendue(await lancer(b, annulationDe(s.base, s.ligne), s.base));
    b.etat.regle = null;
    expect(issue.retrouveeApresCoupure).toBe(true);
    expect(issue.annulation).toBe(true);
    const m = mouvementDe(issue.base, issue.ligne)!;
    expect(m.masseG).toBe(-12.5);
    expect(m.remarques).toBe('Annule le mouvement du ' + formaterDate(AUJOURDHUI));
    expect(v2(await b.depot.charger()).mouvements.length).toBe(v2(s.base).mouvements.length + 1);
  });
});

describe('enregistrerMouvement : annulation reprise après une coupure (10.1 D-14)', () => {
  it('annulation écrite, issue incertaine, nouvel essai : déjà annulée, aucune seconde ligne', async () => {
    const b = await creerBanc();
    const s = attendue(await lancer(b, sortie(b)));
    const demande = annulationDe(s.base, s.ligne);
    let faite = false;
    b.etat.regle = (op, _n, c) => {
      if (faite || op !== 'db.set' || c !== 'base/pointeur') return null;
      faite = true;
      return { code: 'unavailable', apresEffet: true };
    };
    const horsLigne: Depot = {
      ...b.depot,
      charger: async () => {
        throw new Error('hors ligne');
      },
    };
    const issue = await enregistrerMouvement(demande, {
      depot: horsLigne,
      base: s.base,
      horloge: () => MAINTENANT,
    });
    b.etat.regle = null;
    expect(issue.type).toBe('incertaine');

    const relue = await b.depot.charger();
    expect(v2(relue).mouvements.length).toBe(v2(s.base).mouvements.length + 1);
    expect(refusee(await lancer(b, demande, relue)).code).toBe('deja_annulee');
    expect((await b.depot.charger()).seq).toBe(relue.seq);
  });
});

describe('enregistrerMouvement : base en repli et relecture non confirmée', () => {
  const enRepli = (b: BaseChargee): BaseChargee => ({ ...b, repli: true });
  const depotRelisantEnRepli = (b: Banc): Depot => ({
    ...b.depot,
    charger: async () => enRepli(await b.depot.charger()),
  });
  const nonConfirmee = (b: Banc): Depot => ({
    ...b.depot,
    charger: async () => ({ ...(await b.depot.charger()), confirmee: false }),
  });
  const avec = (b: Banc, depot: Depot) =>
    enregistrerMouvement(sortie(b), { depot, base: b.base, horloge: () => MAINTENANT });
  const perdreAccuse = (b: Banc, apresEffet: boolean) => {
    let faite = false;
    b.etat.regle = (op, _n, c) => {
      if (!faite && op === 'db.set' && c === 'base/pointeur') {
        faite = true;
        return { code: 'unavailable', apresEffet };
      }
      return null;
    };
  };
  const autreOngletAvance = async (b: Banc) => {
    b.etat.temps += 10_000;
    const autre = await b.depotAutreOnglet();
    await autre.enregistrer(b.base.octets, { seqCharge: b.base.seq, origine: 'ecriture' });
    b.etat.temps += 10_000;
  };

  it('base en repli : refus base_en_repli, aucun upload', async () => {
    const b = await creerBanc();
    const avant = b.claude.journal().length;
    const issue = refusee(await lancer(b, sortie(b), enRepli(b.base)));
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
    const issue = refusee(await lancer(b, sortie(b)));
    b.etat.regle = null;
    expect(issue.code).toBe('injoignable');
    expect(issue.message).toBe(MESSAGE_NON_ENREGISTRE);
    expect(issue.baseRelue).toBeUndefined();
    const journal = b.claude.journal().slice(avant);
    const dernierUpload = journal.map((l) => l.startsWith('assets.upload')).lastIndexOf(true);
    expect(dernierUpload).toBeGreaterThanOrEqual(0);
    expect(journal.slice(dernierUpload + 1).some((l) => l.startsWith('db.get'))).toBe(false);
  });

  it('accusé perdu puis relecture en repli : issue incertaine', async () => {
    const b = await creerBanc();
    perdreAccuse(b, true);
    const issue = await avec(b, depotRelisantEnRepli(b));
    b.etat.regle = null;
    expect(issue).toEqual({ type: 'incertaine', message: MESSAGE_INTERROMPU_MOUVEMENT });
  });

  it('accusé perdu puis relecture non confirmée : incertaine, jamais « non écrit »', async () => {
    const b = await creerBanc();
    perdreAccuse(b, false);
    const issue = await avec(b, nonConfirmee(b));
    b.etat.regle = null;
    expect(issue).toEqual({ type: 'incertaine', message: MESSAGE_INTERROMPU_MOUVEMENT });
  });

  it('accusé perdu puis relecture qui échoue : incertaine', async () => {
    const b = await creerBanc();
    perdreAccuse(b, true);
    const issue = await avec(b, {
      ...b.depot,
      charger: async () => {
        throw new Error('hors ligne');
      },
    });
    b.etat.regle = null;
    expect(issue).toEqual({ type: 'incertaine', message: MESSAGE_INTERROMPU_MOUVEMENT });
  });

  it('base_modifiee puis relecture en repli : refus sans baseRelue', async () => {
    const b = await creerBanc();
    await autreOngletAvance(b);
    const issue = refusee(await avec(b, depotRelisantEnRepli(b)));
    expect(issue.code).toBe('base_modifiee');
    expect(issue.baseRelue).toBeUndefined();
  });

  it('base_modifiee puis relecture non confirmée : refus sans baseRelue', async () => {
    const b = await creerBanc();
    await autreOngletAvance(b);
    const issue = refusee(await avec(b, nonConfirmee(b)));
    expect(issue.code).toBe('base_modifiee');
    expect(issue.baseRelue).toBeUndefined();
  });

  it('succès puis relecture en repli ou non confirmée : enregistrée avec base null', async () => {
    const b = await creerBanc();
    expect(attendueOuNull(await avec(b, depotRelisantEnRepli(b))).base).toBeNull();
    const c = await creerBanc();
    const issue = attendueOuNull(await avec(c, nonConfirmee(c)));
    expect(issue.base).toBeNull();
    expect(issue.retrouveeApresCoupure).toBe(false);
  });
});
