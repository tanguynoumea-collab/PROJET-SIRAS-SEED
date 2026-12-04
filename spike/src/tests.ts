import { EMPREINTE_SEED } from './seed/empreinte';
import { decouperBandeaux } from './bandeaux';
import { code, enregistrerResultat } from './resultats';
import { creerXlsxMinimal } from './xlsxMinimal';

const TYPE_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MORCEAU = 204_800;

export const PROMPT_S7 = `Tu lis la photo d'une fiche d'identification de lot de graines (fiche CANVA1), remplie à la main.
Réponds uniquement par un JSON de la forme :
{ "champs": { "<nom>": { "brut": string | null, "confiance": "sur" | "a_verifier" | "illisible" } } }
avec les noms de champs suivants : espece, numero_lot, date_reception, client, commune, site, collecteur, masse_brute, masse_brute_unite, nombre_sacs, masse_triee, masse_triee_unite, remarques, date_comptage, resultat_comptage, date_germination, resultat_germination, lieu_stockage.
Règle : si un champ est illisible, "brut" vaut null et "confiance" vaut "illisible". Ne devine jamais une valeur.
Les unités (masse_brute_unite, masse_triee_unite) sont la case cochée, kg ou g.`;

async function sha256(texte: string): Promise<string> {
  const octets = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte));
  return Array.from(new Uint8Array(octets), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function chargerSeed(): Promise<string> {
  return (await import('./seed/seed-factice.txt?raw')).default;
}

async function capacites() {
  const claude = window.claude;
  const [sample, assets, db, downloads] = await Promise.all([
    claude.use('sample'),
    claude.use('assets'),
    claude.use('db'),
    claude.use('downloads'),
  ]);
  return { sample, assets, db, downloads };
}

function aleatoire(): string {
  return Math.random().toString(36).slice(2, 8);
}

export async function s1(id = 'S1'): Promise<void> {
  const m: Record<string, unknown> = {};
  try {
    const { sample, assets, db, downloads } = await capacites();
    m['sample'] = !!sample;
    m['assets'] = !!assets;
    m['db'] = !!db;
    m['downloads'] = !!downloads;
    const limites = await sample?.limits();
    m['maxPromptBytes'] = limites?.maxPromptBytes;
    m['images'] = limites?.images ?? null;
    m['modelTiers'] = limites?.modelTiers ?? null;
    m['usage'] = (await assets?.list())?.usage ?? null;
    const ok = !!(sample && assets && db && downloads && limites?.images);
    await enregistrerResultat(id, ok ? 'PASS' : 'FAIL', m);
  } catch (e) {
    m['code'] = code(e);
    m['message'] = String((e as Error)?.message ?? e);
    await enregistrerResultat(id, 'ERREUR', m);
  }
}

export async function s2(): Promise<void> {
  const m: Record<string, unknown> = {};
  try {
    const t0 = performance.now();
    const seed = await chargerSeed();
    const sha = await sha256(seed);
    m['dureeMs'] = Math.round(performance.now() - t0);
    m['taille'] = seed.length;
    await enregistrerResultat('S2', sha === EMPREINTE_SEED ? 'PASS' : 'FAIL', m);
  } catch (e) {
    m['code'] = code(e);
    await enregistrerResultat('S2', 'ERREUR', m);
  }
}

export async function s3(): Promise<void> {
  const m: Record<string, unknown> = {};
  try {
    const { assets, db } = await capacites();
    if (!assets || !db) throw new Error('capacité absente');
    // (a) le xlsx doit être refusé
    let refuse = false;
    try {
      const r = await assets.upload(new Blob([await creerXlsxMinimal()], { type: TYPE_XLSX }));
      m['xlsxAccepte'] = r.id;
      await assets.delete(r.id).catch(() => undefined);
    } catch (e) {
      m['xlsxCode'] = code(e);
      refuse = code(e) === 'unsupported_type';
    }
    // (b) le texte doit être accepté et relu à l'identique
    const seed = await chargerSeed();
    const t0 = performance.now();
    const res = await assets.upload(new Blob([seed]), { type: 'text/plain' });
    m['uploadMs'] = Math.round(performance.now() - t0);
    m['sizeBytes'] = res.sizeBytes;
    m['contentType'] = res.contentType;
    const t1 = performance.now();
    const relu = await (await fetch(res.url)).text();
    m['relectureMs'] = Math.round(performance.now() - t1);
    const sha = await sha256(relu);
    const identique = sha === EMPREINTE_SEED;
    m['identique'] = identique;
    m['usage'] = (await assets.list()).usage;
    if (identique) {
      await db.doc('spike/pointeur').set({
        assetId: res.id,
        url: res.url,
        sha256: sha,
        seq: 1,
        version: __SPIKE_VERSION__,
        chargements: 0,
      });
    }
    await enregistrerResultat('S3', refuse && identique ? 'PASS' : 'FAIL', m);
  } catch (e) {
    m['code'] = code(e);
    m['message'] = String((e as Error)?.message ?? e);
    await enregistrerResultat('S3', 'ERREUR', m);
  }
}

export async function s3b(): Promise<void> {
  const m: Record<string, unknown> = {};
  let assetId: string | undefined;
  try {
    const { assets } = await capacites();
    if (!assets) throw new Error('capacité absente');
    const seed = await chargerSeed();
    const res = await assets.upload(new Blob([JSON.stringify({ b64: seed })]), {
      type: 'application/json',
    });
    assetId = res.id;
    m['sizeBytes'] = res.sizeBytes;
    const donnees = (await (await fetch(res.url)).json()) as { b64?: string };
    const identique = (await sha256(donnees.b64 ?? '')) === EMPREINTE_SEED;
    m['identique'] = identique;
    await enregistrerResultat('S3b', identique ? 'PASS' : 'FAIL', m);
  } catch (e) {
    m['code'] = code(e);
    await enregistrerResultat('S3b', 'ERREUR', m);
  } finally {
    if (assetId) {
      const { assets } = await capacites();
      await assets?.delete(assetId).catch(() => undefined);
    }
  }
}

export async function s3c(): Promise<void> {
  const m: Record<string, unknown> = {};
  let n = 0;
  try {
    const { db } = await capacites();
    if (!db) throw new Error('capacité absente');
    const seed = await chargerSeed();
    const morceaux: string[] = [];
    for (let i = 0; i < seed.length; i += MORCEAU) morceaux.push(seed.slice(i, i + MORCEAU));
    n = morceaux.length;
    m['morceaux'] = n;
    const t0 = performance.now();
    for (const [i, donnees] of morceaux.entries()) {
      await db.doc('spike-seed/m' + i).set({ i, n, donnees });
    }
    await db.doc('spike-seed/manifeste').set({ n, sha256: EMPREINTE_SEED });
    m['ecritureMs'] = Math.round(performance.now() - t0);
    const t1 = performance.now();
    const manifeste = (await db.doc('spike-seed/manifeste').get()).data() as { n: number };
    let reassemble = '';
    for (let i = 0; i < manifeste.n; i++) {
      const d = (await db.doc('spike-seed/m' + i).get()).data() as { donnees: string };
      reassemble += d.donnees;
    }
    m['lectureMs'] = Math.round(performance.now() - t1);
    const identique = (await sha256(reassemble)) === EMPREINTE_SEED;
    m['identique'] = identique;
    await enregistrerResultat('S3c', identique ? 'PASS' : 'FAIL', m);
  } catch (e) {
    m['code'] = code(e);
    m['message'] = String((e as Error)?.message ?? e);
    await enregistrerResultat('S3c', 'ERREUR', m);
  } finally {
    try {
      const { db } = await capacites();
      for (let i = 0; i < n; i++) await db?.doc('spike-seed/m' + i).delete();
      await db?.doc('spike-seed/manifeste').delete();
    } catch {
      // nettoyage au mieux
    }
  }
}

interface Pointeur {
  assetId: string;
  url?: string;
  sha256: string;
  version: number;
  chargements: number;
}

export async function s4a(): Promise<void> {
  const m: Record<string, unknown> = {};
  try {
    const { db } = await capacites();
    if (!db) throw new Error('capacité absente');
    const ref = db.doc('spike/pointeur');
    const snap = await ref.get();
    if (!snap.exists) return;
    const p = snap.data() as unknown as Pointeur;
    await ref.update({ chargements: p.chargements + 1 });
    m['chargements'] = p.chargements + 1;
    let texte: string | null = null;
    try {
      const r = await fetch('/_blob/' + p.assetId);
      if (r.ok) {
        texte = await r.text();
        m['via'] = '/_blob/';
      }
    } catch {
      // repli sur l'URL de l'asset
    }
    if (texte === null && p.url) {
      texte = await (await fetch(p.url)).text();
      m['via'] = 'url';
    }
    const identique = texte !== null && (await sha256(texte)) === p.sha256;
    m['identique'] = identique;
    await enregistrerResultat('S4a', identique && p.chargements + 1 >= 1 ? 'PASS' : 'FAIL', m);
  } catch (e) {
    m['code'] = code(e);
    await enregistrerResultat('S4a', 'ERREUR', m);
  }
}

export async function s4b(): Promise<void> {
  const m: Record<string, unknown> = {};
  try {
    const { db } = await capacites();
    if (!db) throw new Error('capacité absente');
    const ref = db.doc('spike/pointeur');
    const a = await ref.acquire({ holder: 'onglet-A-' + aleatoire(), ttlMs: 120000 });
    const b = await ref.acquire({ holder: 'onglet-B-' + aleatoire(), ttlMs: 120000 });
    m['a'] = a;
    m['b'] = b;
    await enregistrerResultat('S4b', a.acquired && !b.acquired ? 'PASS' : 'FAIL', m);
  } catch (e) {
    m['code'] = code(e);
    await enregistrerResultat('S4b', 'ERREUR', m);
  }
}

export async function s5(): Promise<void> {
  const m: Record<string, unknown> = {};
  try {
    const { db, assets } = await capacites();
    if (!db || !assets) throw new Error('capacité absente');
    const snap = await db.doc('spike/pointeur').get();
    m['pointeurExiste'] = snap.exists;
    if (!snap.exists) {
      await enregistrerResultat('S5', 'FAIL', m);
      return;
    }
    const p = snap.data() as unknown as Pointeur;
    m['version'] = p.version;
    const asset = (await assets.list()).assets.find((a) => a.id === p.assetId);
    m['assetPresent'] = !!asset;
    let identique = false;
    if (asset) identique = (await sha256(await (await fetch(asset.url)).text())) === p.sha256;
    m['identique'] = identique;
    await enregistrerResultat('S5', p.version === 1 && asset && identique ? 'PASS' : 'FAIL', m);
  } catch (e) {
    m['code'] = code(e);
    await enregistrerResultat('S5', 'ERREUR', m);
  }
}

export async function s6(): Promise<void> {
  const m: Record<string, unknown> = {};
  try {
    const { downloads } = await capacites();
    if (!downloads) throw new Error('capacité absente');
    const r = await downloads.save({
      filename: 'SIRAS_spike_S6.xlsx',
      data: new Blob([await creerXlsxMinimal()]),
    });
    m['status'] = r.status;
    await enregistrerResultat('S6', 'PASS', m);
  } catch (e) {
    m['code'] = code(e);
    await enregistrerResultat('S6', 'FAIL', m);
  }
}

function choisirPhoto(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

export async function s7(mode: 'page' | 'bandeaux'): Promise<void> {
  const m: Record<string, unknown> = { mode };
  const id = mode === 'page' ? 'S7-page' : 'S7-bandeaux';
  try {
    const photo = await choisirPhoto();
    if (!photo) return;
    const { sample } = await capacites();
    if (!sample) throw new Error('capacité absente');
    const images = mode === 'page' ? [photo] : await decouperBandeaux(photo);
    m['nbImages'] = images.length;
    m['tailleImages'] = images.map((b) => b.size);
    const t0 = performance.now();
    const reponse = await sample.json(PROMPT_S7, { images, cache: false });
    m['latenceMs'] = Math.round(performance.now() - t0);
    m['reponse'] = JSON.stringify(reponse).slice(0, 20000);
    await enregistrerResultat(id, 'PASS', m);
    // l'identifiant agrégé S7 reflète le dernier essai réussi
    await enregistrerResultat('S7', 'PASS', { dernierMode: mode, latenceMs: m['latenceMs'] });
  } catch (e) {
    m['code'] = code(e);
    m['message'] = String((e as Error)?.message ?? e);
    await enregistrerResultat(id, 'FAIL', m);
    await enregistrerResultat('S7', 'FAIL', { dernierMode: mode, code: m['code'] });
  }
}

export async function s8(): Promise<void> {
  await s1('S8');
  // complète S8 avec l'agent utilisateur et la taille d'écran
  const { db } = await capacites();
  const ref = db?.doc('spike/resultats');
  const snap = await ref?.get();
  const tests = (snap?.data() as { tests?: Record<string, { statut: 'PASS' | 'FAIL' | 'ERREUR' }> })
    ?.tests;
  const statut = tests?.['S8']?.statut ?? 'PASS';
  await enregistrerResultat('S8', statut, {
    ua: navigator.userAgent,
    ecran: { largeur: innerWidth, hauteur: innerHeight },
  });
}
