// Dépôt de la base : le pointeur `base/pointeur` est la seule vérité. Un enregistrement suit
// verrou -> contrôle de séquence -> upload -> vérification -> renouvellement du bail -> relecture
// du pointeur -> pointeur (un seul set) -> ménage.
// Une panne à n'importe quel appel laisse l'ancienne ou la nouvelle base, jamais autre chose.
// Une lecture du pointeur servie par le cache ou portant une écriture en attente n'est jamais tenue
// pour confirmée (D-01) : charger et enregistrer refusent « injoignable ». Seul demarrer la tolère.
import { ErreurAnnexe } from '../domaine/base/annexe';
import { depuisBase64, versBase64 } from '../domaine/base/base64';
import { sha256Hex } from '../domaine/base/empreinte';
import { assurerFullCalc, MESSAGES_REFUS, validerExportSiras } from '../domaine/base/signature';
import { classeurV1Vide } from '../domaine/modele/classeurV1Vide';
import type { Classeur } from '../domaine/modele/types';
import type { ClasseurV2 } from '../domaine/modele/typesV2';
import { ErreurLecture, MESSAGE_FORMAT_INCONNU } from '../domaine/xlsx/erreurs';
import { detecterFormat } from '../domaine/xlsx/format';
import { lireClasseurV2 } from '../domaine/xlsx/lectureV2';
import { ouvrirClasseur } from '../domaine/xlsx/zip';
import { ErreurDepot } from './erreurs';
import {
  schemaPointeur,
  type BaseChargee,
  type Depot,
  type DependancesDepot,
  type Origine,
  type IssueRestauration,
  type Pointeur,
  type VersionBase,
  type VersionLue,
} from './types';

const CHEMIN_POINTEUR = 'base/pointeur';
const CHEMIN_VERROU = 'base/verrou';
const PAS_ATTENTE_MS = 2_000;
const ATTENTE_MAX_MS = 30_000;
// Bail d'écriture : 30 s, renouvelé avant le pointeur, raccourci au mieux à la fin (D-10).
const TTL_ECRITURE_MS = 30_000;
const TTL_RELACHE_MS = 1_000;

const CODES_ABSENT = new Set(['introuvable', 'not_found']);

function codeDe(e: unknown): string | undefined {
  return typeof e === 'object' && e !== null && 'code' in e
    ? String((e as { code: unknown }).code)
    : undefined;
}

// Une écriture refusée (viewer sans droit) n'est jamais réessayée : lecture seule.
function traduire(e: unknown): ErreurDepot {
  if (e instanceof ErreurDepot) return e;
  const code = codeDe(e);
  if (code === 'invalid_argument' || code === 'not_granted' || code === 'revoked') {
    return new ErreurDepot('lecture_seule', undefined, { cause: e });
  }
  return new ErreurDepot('injoignable', undefined, { cause: e });
}

// Une base au format 1 lève format_ancien, sans repli sur une version précédente (D-09, D-25).
async function lireContenu(
  octets: Uint8Array,
): Promise<{ classeur: Classeur; classeurV2: ClasseurV2 | null }> {
  const format = detecterFormat(await ouvrirClasseur(octets));
  if (format === 'v2')
    return { classeur: classeurV1Vide(), classeurV2: await lireClasseurV2(octets) };
  if (format === 'v1') throw new ErreurDepot('format_ancien');
  throw new ErreurLecture('format_inconnu', MESSAGE_FORMAT_INCONNU);
}

export function creerDepot(dep: DependancesDepot): Depot {
  const attendre = dep.attendre ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  async function lirePointeur(): Promise<{
    pointeur: Pointeur | null;
    existe: boolean;
    fromCache: boolean;
    hasPendingWrites: boolean;
  }> {
    if (dep.db === null) throw new ErreurDepot('capacite_absente');
    try {
      const snap = await dep.db.doc(CHEMIN_POINTEUR).get();
      const analyse = snap.exists ? schemaPointeur.safeParse(snap.data()) : null;
      return {
        pointeur: analyse?.success ? analyse.data : null,
        existe: snap.exists,
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
      };
    } catch (e) {
      throw new ErreurDepot('injoignable', undefined, { cause: e });
    }
  }

  async function chargerDepuis(accepterNonConfirme: boolean): Promise<BaseChargee> {
    if (dep.db === null || dep.lireAssetTexte === null) throw new ErreurDepot('capacite_absente');
    const { pointeur, fromCache, hasPendingWrites } = await lirePointeur();
    const confirmee = !fromCache && !hasPendingWrites;
    if (!confirmee && !accepterNonConfirme) throw new ErreurDepot('injoignable');
    if (pointeur === null) throw new ErreurDepot('base_introuvable');
    for (const candidat of [pointeur.courant, ...pointeur.precedentes]) {
      // Repli seulement sur une corruption avérée (absent, empreinte fausse, illisible).
      // Une panne passagère n'est jamais prise pour une corruption (D-01).
      let texte: string;
      try {
        texte = await dep.lireAssetTexte(candidat.assetId);
      } catch (e) {
        const code = codeDe(e);
        if (code !== undefined && CODES_ABSENT.has(code)) continue;
        throw new ErreurDepot('injoignable', undefined, { cause: e });
      }
      let octets: Uint8Array;
      try {
        octets = depuisBase64(texte);
      } catch {
        continue;
      }
      if ((await sha256Hex(octets)) !== candidat.sha256) continue;
      let contenu;
      try {
        contenu = await lireContenu(octets);
      } catch (e) {
        // Jamais de repli sur un format ancien (D-25) ; toute autre erreur = corruption.
        if (e instanceof ErreurDepot && e.code === 'format_ancien') throw e;
        continue;
      }
      return {
        octets,
        classeur: contenu.classeur,
        classeurV2: contenu.classeurV2,
        // En repli, seq = celui de la version chargée : le dépôt refuse toute écriture
        // « ecriture » tant que l'utilisatrice n'a pas accepté de repartir de cette version (D-02).
        seq: candidat.seq,
        seqPointeur: pointeur.courant.seq,
        version: candidat,
        precedentes: pointeur.precedentes,
        repli: candidat !== pointeur.courant,
        confirmee,
      };
    }
    throw new ErreurDepot('base_introuvable');
  }

  const charger = (): Promise<BaseChargee> => chargerDepuis(false);

  // Une seule écriture à la fois par dépôt (fiche, sortie, restauration, retour à une version),
  // en plus du verrou d'onglet de baseStore et du bail db entre onglets.
  let file: Promise<void> = Promise.resolve();
  function enFile<T>(travail: () => Promise<T>): Promise<T> {
    const r = file.then(travail);
    file = r.then(
      () => undefined,
      () => undefined,
    );
    return r;
  }

  async function enregistrerInterne(
    octets: Uint8Array,
    opts: { seqCharge: number | null; origine: Origine },
  ): Promise<VersionBase> {
    if (dep.db === null || dep.lireAssetTexte === null) throw new ErreurDepot('capacite_absente');
    if (dep.assets === null) throw new ErreurDepot('lecture_seule');
    const { db, assets, lireAssetTexte } = dep;

    let assetId: string | null = null;
    let setAppele = false;
    let bascule = false;
    let bailPris = false;
    try {
      const bail = await db
        .doc(CHEMIN_VERROU)
        .acquire({ holder: dep.idOnglet, ttlMs: TTL_ECRITURE_MS });
      if (!bail.acquired) throw new ErreurDepot('verrou_occupe');
      bailPris = true;

      const lu = await db.doc(CHEMIN_POINTEUR).get();
      if (lu.metadata.fromCache || lu.metadata.hasPendingWrites) {
        throw new ErreurDepot('injoignable');
      }
      const analyse = lu.exists ? schemaPointeur.safeParse(lu.data()) : null;
      const p = analyse?.success ? analyse.data : null;
      if ((p?.courant.seq ?? null) !== opts.seqCharge) {
        throw new ErreurDepot('base_modifiee');
      }

      const sha = await sha256Hex(octets);
      const depose = await assets.upload(new Blob([versBase64(octets)], { type: 'text/plain' }), {
        type: 'text/plain',
      });
      assetId = depose.id;

      let relu: string | null = null;
      try {
        relu = await sha256Hex(depuisBase64(await lireAssetTexte(depose.id)));
      } catch {
        relu = null;
      }
      if (relu !== sha) throw new ErreurDepot('verification');

      const nouveau: VersionBase = {
        assetId: depose.id,
        sha256: sha,
        octets: octets.length,
        seq: (p?.courant.seq ?? 0) + 1,
        enregistreLe: dep.horloge().toISOString(),
        origine: opts.origine,
      };
      const anciennes = p === null ? [] : [p.courant, ...p.precedentes];
      // Un upload lent ne doit pas laisser expirer le bail avant le pointeur : renouvellement
      // par le même détenteur. S'il est refusé, personne n'a basculé : on retire l'asset.
      const renouvele = await db
        .doc(CHEMIN_VERROU)
        .acquire({ holder: dep.idOnglet, ttlMs: TTL_ECRITURE_MS });
      if (!renouvele.acquired) throw new ErreurDepot('verrou_occupe');
      // Le bail a pu expirer pendant un envoi lent : un autre onglet a pu écrire. On relit avant
      // set (DATA-003).
      const reluApres = await db.doc(CHEMIN_POINTEUR).get();
      if (reluApres.metadata.fromCache || reluApres.metadata.hasPendingWrites) {
        throw new ErreurDepot('injoignable');
      }
      const analyseApres = reluApres.exists ? schemaPointeur.safeParse(reluApres.data()) : null;
      const pApres = analyseApres?.success ? analyseApres.data : null;
      if ((pApres?.courant.seq ?? null) !== (p?.courant.seq ?? null)) {
        throw new ErreurDepot('base_modifiee');
      }
      setAppele = true;
      await db.doc(CHEMIN_POINTEUR).set({
        schema: 1,
        courant: nouveau,
        precedentes: anciennes.slice(0, 2),
      } satisfies Pointeur);
      bascule = true;

      // Ménage au mieux : une base valide est déjà en place quoi qu'il arrive ici.
      for (const sortie of anciennes.slice(2)) {
        await assets.delete(sortie.assetId).catch(() => undefined);
      }
      return nouveau;
    } catch (e) {
      // L'asset téléversé ne se supprime jamais si set a été appelé : issue inconnue (accusé
      // perdu), le pointeur peut très bien avoir basculé sur lui.
      if (setAppele && !bascule) {
        const t = traduire(e);
        throw t.code === 'lecture_seule'
          ? t
          : new ErreurDepot('issue_inconnue', undefined, { cause: e });
      }
      if (assetId !== null && !bascule) {
        await assets.delete(assetId).catch(() => undefined);
      }
      throw traduire(e);
    } finally {
      // Relâchement au mieux (succès comme échec) : même détenteur, bail minimal. Si la plateforme
      // ignore le raccourcissement, le bail expire seul ; l'échec ici ne change jamais l'issue.
      if (bailPris) {
        try {
          await db.doc(CHEMIN_VERROU).acquire({ holder: dep.idOnglet, ttlMs: TTL_RELACHE_MS });
        } catch {
          // ignoré
        }
      }
    }
  }

  function enregistrer(
    octets: Uint8Array,
    opts: { seqCharge: number | null; origine: Origine },
  ): Promise<VersionBase> {
    return enFile(() => enregistrerInterne(octets, opts));
  }

  async function demarrer(): Promise<{ base: BaseChargee; amorcee: boolean }> {
    if (dep.db === null || dep.assets === null || dep.lireAssetTexte === null) {
      throw new ErreurDepot('capacite_absente');
    }
    const db = dep.db;
    const premier = await lirePointeur();
    if (premier.existe) return { base: await chargerDepuis(true), amorcee: false };
    // Absence incertaine (cache local) : jamais d'amorçage.
    if (premier.fromCache) throw new ErreurDepot('injoignable');

    let bail;
    try {
      bail = await db.doc(CHEMIN_VERROU).acquire({ holder: dep.idOnglet, ttlMs: 120_000 });
    } catch (e) {
      throw traduire(e);
    }
    if (!bail.acquired) {
      let attendu = 0;
      while (attendu < ATTENTE_MAX_MS) {
        await attendre(PAS_ATTENTE_MS);
        attendu += PAS_ATTENTE_MS;
        const relu = await lirePointeur();
        if (relu.existe) return { base: await chargerDepuis(true), amorcee: false };
      }
      throw new ErreurDepot('amorcage_en_cours');
    }

    // Bail obtenu : relecture du pointeur avant d'écrire quoi que ce soit.
    const apres = await lirePointeur();
    if (apres.existe) return { base: await chargerDepuis(true), amorcee: false };
    if (apres.fromCache) throw new ErreurDepot('injoignable');

    let annexe;
    try {
      annexe = await dep.lireAnnexe();
    } catch (e) {
      if (e instanceof ErreurAnnexe)
        throw new ErreurDepot('annexe_illisible', undefined, { cause: e });
      throw new ErreurDepot('injoignable', undefined, { cause: e });
    }
    if (annexe === 'absente') throw new ErreurDepot('annexe_absente');
    try {
      if (detecterFormat(await ouvrirClasseur(annexe.octets)) === 'v1') {
        throw new ErreurDepot('format_ancien');
      }
    } catch (e) {
      if (e instanceof ErreurDepot) throw e;
      throw new ErreurDepot('annexe_illisible', undefined, { cause: e });
    }
    const valide = await validerExportSiras(annexe.octets);
    if (!valide.ok) throw new ErreurDepot('annexe_illisible');
    const octets = await assurerFullCalc(valide.octets);

    // Même holder : enregistrer() renouvelle le bail (jamais verrou_occupe face à soi-même).
    await enregistrer(octets, { seqCharge: null, origine: 'amorcage' });
    return { base: await chargerDepuis(true), amorcee: true };
  }

  // Relecture après une écriture réussie : jamais de repli (D-03), base = null à relire plus tard.
  async function chargerApres(): Promise<BaseChargee | null> {
    try {
      const b = await charger();
      return b.repli ? null : b;
    } catch {
      return null;
    }
  }

  async function lireVersionInterne(version: VersionBase): Promise<VersionLue> {
    if (dep.lireAssetTexte === null) throw new ErreurDepot('capacite_absente');
    let texte: string;
    try {
      texte = await dep.lireAssetTexte(version.assetId);
    } catch (e) {
      const code = codeDe(e);
      if (code !== undefined && CODES_ABSENT.has(code)) {
        throw new ErreurDepot('version_illisible', undefined, { cause: e });
      }
      throw new ErreurDepot('injoignable', undefined, { cause: e });
    }
    try {
      const octets = depuisBase64(texte);
      if ((await sha256Hex(octets)) !== version.sha256) throw new Error('empreinte');
      return { version, octets, ...(await lireContenu(octets)) };
    } catch (e) {
      throw new ErreurDepot('version_illisible', undefined, { cause: e });
    }
  }

  function restaurer(
    octets: Uint8Array,
    opts: { seqAttendu: number | null },
  ): Promise<IssueRestauration> {
    return enFile(async () => {
      const valide = await validerExportSiras(octets);
      if (!valide.ok) {
        throw new ErreurDepot('restauration_refusee', MESSAGES_REFUS[valide.code]);
      }
      const version = await enregistrerInterne(valide.octets, {
        seqCharge: opts.seqAttendu,
        origine: 'restauration',
      });
      return { version, base: await chargerApres() };
    });
  }

  // Toujours un nouvel upload : réutiliser l'assetId laisserait le ménage supprimer l'asset du
  // nouveau courant.
  function revenirA(
    version: VersionBase,
    opts: { seqAttendu: number },
  ): Promise<IssueRestauration> {
    return enFile(async () => {
      const lue = await lireVersionInterne(version);
      const nouvelle = await enregistrerInterne(lue.octets, {
        seqCharge: opts.seqAttendu,
        origine: 'restauration',
      });
      return { version: nouvelle, base: await chargerApres() };
    });
  }

  async function lireSeqCourant(): Promise<number | null> {
    return (await lirePointeur()).pointeur?.courant.seq ?? null;
  }

  return {
    demarrer,
    charger,
    enregistrer,
    restaurer,
    lireVersion: lireVersionInterne,
    revenirA,
    lireSeqCourant,
  };
}
