// DS-01 (04.3) : deux appareils partagent le même factice (même db, mêmes assets). Chacun a son
// dépôt de réception et son dépôt de base. Toutes les valeurs sont fictives.
import { beforeAll, describe, expect, it } from 'vitest';
import { miniV2Signee } from '../../tests/fixtures/baseV2';
import { creerClaudeFactice, type ClaudeFactice } from '../plateforme/factice/creerClaudeFactice';
import { creerDepot } from './depot';
import { ErreurDepot } from './erreurs';
import {
  enregistrerFiche,
  MESSAGE_DEJA_TRAITEE,
  type IssueEnregistrement,
} from './enregistrerFiche';
import { creerDepotReception, type DepotReception, type FicheReception } from './reception';
import type { AnnexeLue, BaseChargee, Depot } from './types';

const MAINTENANT = new Date('2026-12-07T09:00:00Z');

const SAISIE_OK = {
  espece: 'GTA',
  dateReception: '03/12/26',
  commune: 'Commune Test 1',
  site: 'Site Test A',
  client: 'Client Test X',
  collecteur: 'Collecteur Test',
  masseBrute: '1,25',
  masseBruteUnite: 'kg',
  masseTriee: '900',
  masseTrieeUnite: 'g',
  remarques: 'Fiche fictive',
} as const;

let mini: Uint8Array;
beforeAll(async () => {
  mini = await miniV2Signee();
});

interface Appareil {
  depot: Depot;
  reception: DepotReception;
  base: BaseChargee;
}

interface Banc {
  claude: ClaudeFactice;
  telephone: Appareil;
  /** Fabrique un appareil neuf : ses dépôts, sa base chargée maintenant. */
  nouvelAppareil(idOnglet: string): Promise<Appareil>;
}

async function creerBanc(): Promise<Banc> {
  const claude = creerClaudeFactice({ maintenant: () => MAINTENANT.getTime() });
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
  const premier = fabriquer('onglet-A');
  await premier.enregistrer(mini, { seqCharge: null, origine: 'amorcage' });
  const nouvelAppareil = async (idOnglet: string): Promise<Appareil> => {
    const depot = idOnglet === 'onglet-A' ? premier : fabriquer(idOnglet);
    return {
      depot,
      reception: creerDepotReception({ db, assets, horloge: () => MAINTENANT }),
      base: await depot.charger(),
    };
  };
  return { claude, telephone: await nouvelAppareil('onglet-A'), nouvelAppareil };
}

async function fichePrete(a: Appareil, remarques = 'Fiche fictive'): Promise<FicheReception> {
  const f = await a.reception.creer({ source: 'manuelle', photo: null });
  const prete: FicheReception = {
    ...f,
    statut: 'a_valider',
    saisie: { textes: { ...SAISIE_OK, remarques }, origineNumero: 'propose', horsListe: [] },
  };
  await a.reception.ecrire(prete);
  return prete;
}

const lancer = (a: Appareil, f: FicheReception) =>
  enregistrerFiche(f, {
    depot: a.depot,
    reception: a.reception,
    base: a.base,
    horloge: () => MAINTENANT,
    numerosFile: [],
  });

const docDe = (b: Banc, id: string) =>
  b.claude.inspecter().docs[`reception/${id}`] as FicheReception;

function refusee(i: IssueEnregistrement): Extract<IssueEnregistrement, { type: 'refusee' }> {
  if (i.type !== 'refusee') throw new Error('enregistrement inattendu');
  return i;
}

function enregistree(
  i: IssueEnregistrement,
): Extract<IssueEnregistrement, { type: 'enregistree' }> {
  if (i.type !== 'enregistree') throw new Error('refus inattendu : ' + i.message);
  return i;
}

const lotsDe = async (a: Appareil, remarques: string) =>
  (await a.depot.charger()).classeurV2!.lots.filter((l) => l.remarques === remarques);

describe('DS-01 : une fiche enregistrée ailleurs n’est jamais réécrite', () => {
  it('DS-01 A1 : l’écriture ordinaire de l’autre appareil est refusée', async () => {
    const b = await creerBanc();
    const appareil2 = await b.nouvelAppareil('onglet-B');
    const f = await fichePrete(b.telephone);
    const copie2: FicheReception = { ...f };
    enregistree(await lancer(b.telephone, f));
    const apres = docDe(b, f.id);
    expect(apres.statut).toBe('enregistree');

    await expect(
      appareil2.reception.ecrire({ ...copie2, statut: 'a_valider' }),
    ).rejects.toMatchObject({ code: 'fiche_deja_enregistree' });
    expect(docDe(b, f.id)).toEqual(apres);
    expect(await lotsDe(b.telephone, 'Fiche fictive')).toHaveLength(1);
  });

  it('DS-01 A2 : l’enregistrement de l’autre appareil rend deja_traitee sans journal ni upload', async () => {
    const b = await creerBanc();
    const appareil2 = await b.nouvelAppareil('onglet-B');
    const f = await fichePrete(b.telephone);
    enregistree(await lancer(b.telephone, f));
    const avant = b.claude.journal().length;

    const issue = refusee(await lancer(appareil2, { ...f }));
    expect(issue.code).toBe('deja_traitee');
    expect(issue.message).toBe(MESSAGE_DEJA_TRAITEE);
    expect(issue.fiche.statut).toBe('enregistree');
    const appels = b.claude.journal().slice(avant);
    expect(appels.filter((l) => l === `db.set reception/${f.id}`)).toHaveLength(0);
    expect(appels).not.toContain('assets.upload');
    expect(await lotsDe(b.telephone, 'Fiche fictive')).toHaveLength(1);
  });

  it('DS-01 A3 : la remise à valider d’un autre journal est refusée', async () => {
    const b = await creerBanc();
    const appareil2 = await b.nouvelAppareil('onglet-B');
    const f = await fichePrete(b.telephone);
    enregistree(await lancer(b.telephone, f));

    await expect(
      appareil2.reception.ecrire(
        { ...f, statut: 'a_valider' },
        { depuisEnregistrement: true, journalAttendu: '2026-01-01T00:00:00.000Z' },
      ),
    ).rejects.toMatchObject({ code: 'journal_different' });
    expect(docDe(b, f.id).statut).toBe('enregistree');
  });

  it('DS-01 A4 : échec certain alors que l’autre appareil a conclu entre-temps', async () => {
    const b = await creerBanc();
    const appareil2 = await b.nouvelAppareil('onglet-B');
    const f = await fichePrete(b.telephone);
    const journalAutre = {
      numeroRetenu: '260001',
      especeEcrite: 'ASP',
      dateReceptionSerie: 46000,
      seqAvant: 0,
      debuteLe: '2026-01-01T00:00:00.000Z',
    };
    const conclueAilleurs: FicheReception = {
      ...f,
      statut: 'enregistree',
      journal: journalAutre,
      resultat: {
        numeroLot: '260001',
        ligne: 2,
        seqBase: 1,
        enregistreLe: '2026-01-01T00:00:00.000Z',
        photoAttachee: true,
      },
    };
    const depotEnveloppe: Depot = {
      ...appareil2.depot,
      enregistrer: async () => {
        await b.telephone.reception.ecrire(conclueAilleurs);
        throw new ErreurDepot('base_modifiee');
      },
    };

    const issue = refusee(await lancer({ ...appareil2, depot: depotEnveloppe }, { ...f }));
    expect(issue.code).toBe('deja_traitee');
    expect(issue.fiche.statut).toBe('enregistree');
    const doc = docDe(b, f.id);
    expect(doc.statut).toBe('enregistree');
    expect(doc.journal).toEqual(journalAutre);
  });

  it('DS-01 A5 : scénario du rapport, aucun doublon ni numéro N+2', async () => {
    const b = await creerBanc();
    const pc = await b.nouvelAppareil('onglet-B');
    const x = await fichePrete(b.telephone, 'Fiche X fictive');
    const y = await fichePrete(b.telephone, 'Fiche Y fictive');

    // Le téléphone enregistre Y (numéro N) puis X (N+1) ; le PC garde sa base périmée.
    const issueY = enregistree(await lancer(b.telephone, y));
    const baseTel = issueY.base!;
    const issueX = enregistree(await lancer({ ...b.telephone, base: baseTel }, x));
    expect(issueX.numeroLot).not.toBe(issueY.numeroLot);

    const refus1 = refusee(await lancer(pc, { ...x }));
    expect(refus1.code).toBe('deja_traitee');
    expect(await lotsDe(pc, 'Fiche X fictive')).toHaveLength(1);

    const relue = await pc.depot.charger();
    const refus2 = refusee(await lancer({ ...pc, base: relue }, refus1.fiche));
    expect(['a_verifier', 'deja_traitee']).toContain(refus2.code);

    const finale = await pc.depot.charger();
    expect(finale.classeurV2!.lots.filter((l) => l.remarques === 'Fiche X fictive')).toHaveLength(
      1,
    );
    expect(finale.classeurV2!.lots.filter((l) => l.remarques === 'Fiche Y fictive')).toHaveLength(
      1,
    );
    const numeros = finale
      .classeurV2!.lots.filter((l) => l.remarques !== null && l.remarques.startsWith('Fiche '))
      .map((l) => l.numeroLot);
    expect(numeros).toHaveLength(2);
    expect(new Set(numeros).size).toBe(2);
  });
});
