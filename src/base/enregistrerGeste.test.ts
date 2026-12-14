import { beforeEach, describe, expect, it, vi } from 'vitest';
import { miniV2Signee } from '../../tests/fixtures/baseV2';
import { serieDuJourLocal } from '../domaine/dates/serie';
import { preparerExport, validerExportSiras } from '../domaine/base/signature';
import type { SaisieCloture, SaisieTest, SaisieTri } from '../domaine/gestes/types';
import { calculerStatutV2 } from '../domaine/stock/statut';
import { calculerVue } from '../domaine/stock/vueLots';
import {
  creerClaudeFactice,
  type ClaudeFactice,
  type OperationFactice,
  type PanneFactice,
} from '../plateforme/factice/creerClaudeFactice';
import { creerDepot } from './depot';
import { MESSAGE_BASE_EN_REPLI } from './erreurs';
import {
  enregistrerGeste,
  MESSAGE_INTERROMPU_GESTE,
  MESSAGE_TESTS_EPUISES,
  type DemandeGeste,
  type IssueGeste,
} from './enregistrerGeste';
import type { AnnexeLue, BaseChargee, Depot } from './types';

// appliquerOperation réel, mais compté : un refus de contrôle ou de capacité ne l'appelle jamais.
const forcage = vi.hoisted(() => ({ appels: 0 }));
vi.mock('../domaine/xlsx/operation', async (original) => {
  const reel = await original<typeof import('../domaine/xlsx/operation')>();
  return {
    ...reel,
    appliquerOperation: async (...args: Parameters<typeof reel.appliquerOperation>) => {
      forcage.appels += 1;
      return reel.appliquerOperation(...args);
    },
  };
});

const MAINTENANT = new Date(2026, 11, 14, 9, 0);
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
  forcage.appels = 0;
});

async function creerBanc(): Promise<Banc> {
  const amorce = await miniV2Signee();
  const etat: Banc['etat'] = { regle: null, temps: Date.parse('2026-12-14T09:00:00Z') };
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

const v2 = (b: BaseChargee) => b.classeurV2;
const lotDe = (b: BaseChargee, id: string) => v2(b).lots.find((l) => l.identifiant === id)!;
const calcule = (b: BaseChargee, id: string) =>
  calculerVue(v2(b)).lots.find((l) => l.lot.identifiant === id)!;

const lancer = (b: Banc, demande: DemandeGeste, base: BaseChargee = b.base, depot = b.depot) =>
  enregistrerGeste(demande, { depot, base, horloge: () => MAINTENANT });

const tri = (lot: string, masseTexte = '150'): DemandeGeste => {
  const saisie: SaisieTri = { lot, masseTexte, dateSerie: AUJOURDHUI };
  return { type: 'tri', saisie };
};
const cloture = (extra: Partial<SaisieCloture>): DemandeGeste => ({
  type: 'cloture',
  saisie: {
    lot: 'TST-260101',
    cloture: 'Fusionné',
    motif: '',
    destination: 'TST-260114',
    dateSerie: AUJOURDHUI,
    ...extra,
  },
});
const test = (extra: Partial<SaisieTest> = {}): DemandeGeste => ({
  type: 'test',
  saisie: {
    lot: 'TST-260101',
    type: 'germination',
    dateSerie: AUJOURDHUI,
    valeurTexte: '72',
    ...extra,
  },
});

type Enregistree = Extract<IssueGeste, { type: 'enregistree' }>;
function attendue(i: IssueGeste): Enregistree & { base: BaseChargee } {
  if (i.type !== 'enregistree') {
    throw new Error('issue inattendue : ' + (i.type === 'refusee' ? i.message : i.type));
  }
  if (i.base === null) throw new Error('base relue absente');
  return { ...i, base: i.base };
}
function refusee(i: IssueGeste): Extract<IssueGeste, { type: 'refusee' }> {
  if (i.type !== 'refusee') throw new Error('issue inattendue : ' + i.type);
  return i;
}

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
const nbFusions = (b: BaseChargee): number =>
  v2(b).mouvements.filter((m) => m.typeMouvement?.startsWith('fusion')).length;

describe('enregistrerGeste : écritures des cinq gestes', () => {
  it('tri : complète la ligne du lot et avance le pointeur d’un seq', async () => {
    const b = await creerBanc();
    const issue = attendue(await lancer(b, tri('TST-260109')));
    expect(issue.ligneLot).toBe(10);
    expect(issue.geste).toBe('tri');
    expect(issue.retrouveeApresCoupure).toBe(false);
    expect(issue.base.seq).toBe(b.base.seq + 1);
    expect(issue.message).toBe('Tri enregistré pour le lot TST-260109 : 150 g triés.');
    const lot = calcule(issue.base, 'TST-260109');
    expect(lot.statut).toBe('Disponible');
    expect(lot.restantG).toBe(150);
    expect(lot.lot.dateTri).toBe(AUJOURDHUI);
  });

  it('masse triée d’un lot à masse inconnue : message dédié', async () => {
    const b = await creerBanc();
    const issue = attendue(
      await lancer(b, {
        type: 'masse_triee',
        saisie: { lot: 'TST-260110', masseTexte: '80', dateSerie: AUJOURDHUI },
      }),
    );
    expect(issue.geste).toBe('masse_triee');
    expect(issue.message).toBe('Masse triée enregistrée pour le lot TST-260110 : 80 g.');
    expect(lotDe(issue.base, 'TST-260110').masseTrieeG).toBe(80);
  });

  it('fusion : deux mouvements dans la même écriture, source fusionnée, destination augmentée', async () => {
    const b = await creerBanc();
    const issue = attendue(await lancer(b, cloture({})));
    expect(issue.lignesMouvements).toEqual([18, 19]);
    expect(issue.ligneLot).toBe(2);
    expect(issue.message).toBe(
      'Lot TST-260101 clôturé (Fusionné) : 60 g ajoutés au lot TST-260114.',
    );
    const source = calcule(issue.base, 'TST-260101');
    expect(source.statut).toBe('Fusionné');
    expect(source.lot.fusionneDans).toBe('TST-260114');
    expect(calcule(issue.base, 'TST-260114').restantG).toBe(150);
    expect(nbFusions(issue.base)).toBe(nbFusions(b.base) + 2);
  });

  it('éliminé avec stock : une ligne élimination', async () => {
    const b = await creerBanc();
    const motif = v2(b.base).listes.motifs[0]!;
    const issue = attendue(
      await lancer(b, cloture({ cloture: 'Éliminé', motif, destination: '' })),
    );
    expect(issue.lignesMouvements).toEqual([18]);
    expect(issue.message).toBe('Lot TST-260101 clôturé (Éliminé) : 60 g retirés du stock.');
    const m = v2(issue.base).mouvements.find((x) => x.ligne === 18)!;
    expect(m.typeMouvement).toBe('élimination');
    expect(calcule(issue.base, 'TST-260101').statut).toBe('Éliminé');
  });

  it('introuvable avec stock : un ajustement d’inventaire « introuvable »', async () => {
    const b = await creerBanc();
    const issue = attendue(
      await lancer(b, cloture({ cloture: 'Introuvable', destination: '', motif: '' })),
    );
    const m = v2(issue.base).mouvements.find((x) => x.ligne === 18)!;
    expect(m.typeMouvement).toBe("ajustement d'inventaire");
    expect(m.remarques).toBe('introuvable');
  });

  it('annulation de clôture : plus de statut Éliminé, aucune ligne ajoutée', async () => {
    const b = await creerBanc();
    const issue = attendue(
      await lancer(b, {
        type: 'annulation_cloture',
        saisie: { lot: 'TST-260112', dateSerie: AUJOURDHUI },
      }),
    );
    expect(issue.lignesMouvements).toEqual([]);
    expect(issue.message).toBe('Clôture annulée pour le lot TST-260112.');
    const apres = calcule(issue.base, 'TST-260112');
    // Clôture annulée : le lot (masse triée 100 g, aucun mouvement) redevient Disponible avec 100 g restants.
    expect(apres.restantG).toBe(100);
    expect(apres.statut).toBe(
      calculerStatutV2({
        masseBruteG: apres.lot.masseBruteG,
        masseTrieeG: apres.lot.masseTrieeG,
        cloture: apres.lot.cloture,
        clotureAnnulee: apres.lot.clotureAnnulee,
        restantG: apres.restantG,
      }),
    );
    expect(apres.statut).toBe('Disponible');
    expect(v2(issue.base).mouvements.length).toBe(v2(b.base).mouvements.length);
  });

  it('fusion puis annulation de la clôture de la source : mouvements conservés, destination inchangée (07 D-16)', async () => {
    const b = await creerBanc();
    const fusionnee = attendue(await lancer(b, cloture({})));
    const mouvementsApresFusion = v2(fusionnee.base).mouvements;
    // L'annulation s'applique sur la base relue depuis le dépôt, comme dans l'app.
    const relue = await b.depot.charger();
    const issue = attendue(
      await lancer(
        b,
        { type: 'annulation_cloture', saisie: { lot: 'TST-260101', dateSerie: AUJOURDHUI } },
        relue,
      ),
    );
    expect(issue.lignesMouvements).toEqual([]);
    const source = calcule(issue.base, 'TST-260101');
    expect(source.lot.clotureAnnulee).toBe(AUJOURDHUI);
    expect(source.restantG).toBe(0);
    expect(source.statut).toBe(
      calculerStatutV2({
        masseBruteG: source.lot.masseBruteG,
        masseTrieeG: source.lot.masseTrieeG,
        cloture: source.lot.cloture,
        clotureAnnulee: source.lot.clotureAnnulee,
        restantG: source.restantG,
      }),
    );
    // Les 60 g restent sortis par le mouvement de fusion conservé : sans clôture, le lot est épuisé.
    expect(source.statut).toBe('Épuisé');
    // Destination : 90 g + 60 g fusionnés, l'annulation n'y touche pas.
    expect(calcule(issue.base, 'TST-260114').restantG).toBe(150);
    const mouvements = v2(issue.base).mouvements;
    expect(mouvements.filter((m) => m.typeMouvement === 'fusion sortie')).toHaveLength(
      mouvementsApresFusion.filter((m) => m.typeMouvement === 'fusion sortie').length,
    );
    expect(
      mouvements.some((m) => m.typeMouvement === 'fusion sortie' && m.identifiant === 'TST-260101'),
    ).toBe(true);
    expect(
      mouvements.some((m) => m.typeMouvement === 'fusion entrée' && m.identifiant === 'TST-260114'),
    ).toBe(true);
    expect(mouvements.length).toBe(mouvementsApresFusion.length);
  });

  it('test de germination : ligne de TabTests, taux en fraction', async () => {
    const b = await creerBanc();
    const issue = attendue(await lancer(b, test()));
    expect(issue.ligneTest).toBe(15);
    expect(issue.message).toBe('Test enregistré pour le lot TST-260101 (Germination).');
    const t = v2(issue.base).tests.find((x) => x.ligne === 15)!;
    expect(t.tauxGermination).toBeCloseTo(0.72, 9);
    expect(t.identifiant).toBe('TST-260101');
  });
});

describe('enregistrerGeste : refus', () => {
  it.each([
    ['masse nulle', tri('TST-260109', '0')],
    ['motif absent', cloture({ cloture: 'Éliminé', motif: '', destination: '' })],
    ['destination inconnue', cloture({ destination: 'TST-999999' })],
  ])('contrôle : %s', async (_nom, demande) => {
    const b = await creerBanc();
    const issue = refusee(await lancer(b, demande));
    expect(issue.code).toBe('controle');
    expect(issue.problemes?.length).toBeGreaterThan(0);
    expect(forcage.appels).toBe(0);
    expect((await b.depot.charger()).seq).toBe(b.base.seq);
  });

  it('masse triée déjà écrite entre-temps : refus parlant, rien n’est écrit', async () => {
    const b = await creerBanc();
    const triee = attendue(await lancer(b, tri('TST-260109')));
    // Base de contrôle périmée (lot encore À trier) sur des octets déjà triés par un autre onglet.
    const perimee: BaseChargee = { ...b.base, octets: triee.base.octets };
    const issue = refusee(await lancer(b, tri('TST-260109', '90'), perimee));
    expect(['precondition_echouee', 'cellule_non_vide']).toContain(issue.code);
    expect(issue.message).toContain(
      'Ce lot a déjà une masse triée : corrigez-la par un ajustement',
    );
    expect((await b.depot.charger()).seq).toBe(triee.base.seq);
  });

  it('lignes de TabTests épuisées : refus sans appeler appliquerOperation', async () => {
    const b = await creerBanc();
    const base: BaseChargee = {
      ...b.base,
      classeurV2: {
        ...v2(b.base),
        premiereLigneLibre: { ...v2(b.base).premiereLigneLibre, TabTests: null },
      },
    };
    const issue = refusee(await lancer(b, test(), base));
    expect(issue.code).toBe('lignes_epuisees');
    expect(issue.message).toBe(MESSAGE_TESTS_EPUISES);
    expect(forcage.appels).toBe(0);
  });

  it('base en repli : refus base_en_repli, aucun upload', async () => {
    const b = await creerBanc();
    const avant = b.claude.journal().length;
    const issue = refusee(await lancer(b, tri('TST-260109'), { ...b.base, repli: true }));
    expect(issue.code).toBe('base_en_repli');
    expect(issue.message).toBe(MESSAGE_BASE_EN_REPLI);
    expect(
      b.claude
        .journal()
        .slice(avant)
        .some((l) => l.startsWith('assets.upload')),
    ).toBe(false);
  });

  it('un autre onglet a enregistré d’abord : base_modifiee avec la base relue', async () => {
    const b = await creerBanc();
    b.etat.temps += 10_000;
    const autre = await b.depotAutreOnglet();
    await autre.enregistrer(b.base.octets, { seqCharge: b.base.seq, origine: 'ecriture' });
    b.etat.temps += 10_000;
    const issue = refusee(await lancer(b, tri('TST-260109')));
    expect(issue.code).toBe('base_modifiee');
    expect(issue.baseRelue!.seq).toBeGreaterThan(b.base.seq);
  });
});

describe('enregistrerGeste : accusé perdu', () => {
  it('fusion : retrouvée après coupure, exactement deux mouvements, pas de doublon au renvoi', async () => {
    const b = await creerBanc();
    b.etat.regle = panneUneFois(true);
    const issue = attendue(await lancer(b, cloture({})));
    b.etat.regle = null;
    expect(issue.retrouveeApresCoupure).toBe(true);
    expect(nbFusions(issue.base)).toBe(nbFusions(b.base) + 2);
    // Un second envoi sur la base relue est refusé par le contrôle : aucun doublon.
    const renvoi = refusee(await lancer(b, cloture({}), issue.base));
    expect(renvoi.code).toBe('controle');
    expect(nbFusions(await b.depot.charger())).toBe(nbFusions(b.base) + 2);
  });

  it('panne avant l’écriture du pointeur : refus injoignable, rien d’écrit', async () => {
    const b = await creerBanc();
    b.etat.regle = panneUneFois(false);
    const issue = refusee(await lancer(b, cloture({})));
    b.etat.regle = null;
    expect(issue.code).toBe('injoignable');
    expect(issue.baseRelue!.seq).toBe(b.base.seq);
    expect(nbFusions(issue.baseRelue!)).toBe(nbFusions(b.base));
  });

  it('accusé perdu d’un test : ligne retrouvée', async () => {
    const b = await creerBanc();
    b.etat.regle = panneUneFois(true);
    const issue = attendue(await lancer(b, test()));
    b.etat.regle = null;
    expect(issue.retrouveeApresCoupure).toBe(true);
    expect(v2(issue.base).tests.length).toBe(v2(b.base).tests.length + 1);
  });

  it('accusé perdu puis relecture en repli : incertaine', async () => {
    const b = await creerBanc();
    b.etat.regle = panneUneFois(true);
    const depot: Depot = {
      ...b.depot,
      charger: async () => ({ ...(await b.depot.charger()), repli: true }),
    };
    const issue = await lancer(b, tri('TST-260109'), b.base, depot);
    b.etat.regle = null;
    expect(issue).toEqual({ type: 'incertaine', message: MESSAGE_INTERROMPU_GESTE });
  });

  it('accusé perdu puis relecture non confirmée : incertaine', async () => {
    const b = await creerBanc();
    b.etat.regle = panneUneFois(false);
    const depot: Depot = {
      ...b.depot,
      charger: async () => ({ ...(await b.depot.charger()), confirmee: false }),
    };
    const issue = await lancer(b, tri('TST-260109'), b.base, depot);
    b.etat.regle = null;
    expect(issue).toEqual({ type: 'incertaine', message: MESSAGE_INTERROMPU_GESTE });
  });
});

describe('enregistrerGeste : export et secours après un geste (APP-09)', () => {
  it('la base obtenue s’exporte signée, se valide et se restaure', async () => {
    const b = await creerBanc();
    const issue = attendue(await lancer(b, cloture({})));
    const export_ = await preparerExport(issue.base.octets, MAINTENANT);
    const valide = await validerExportSiras(export_.octets);
    if (!valide.ok) throw new Error('export refusé : ' + valide.message);
    expect(valide.resume.mouvements).toBe(v2(b.base).mouvements.length + 2);
    const restauree = await b.depot.restaurer(export_.octets, { seqAttendu: issue.base.seq });
    expect(restauree.base).not.toBeNull();
    expect(calcule(restauree.base!, 'TST-260101').statut).toBe('Fusionné');
  });
});
