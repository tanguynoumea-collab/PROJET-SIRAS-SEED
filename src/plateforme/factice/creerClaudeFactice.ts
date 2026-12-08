import type { NomCapacite } from '../types';
import { LIMITES_FACTICE as L } from './limites';

// Ce marqueur permet de détecter une fuite du factice dans dist/ (grep au plan 01-06 / 01-13).
export const MARQUEUR_FACTICE = 'SIRAS_FACTICE_7f3a';

export type ModeCapaciteFactice = 'ok' | 'null' | 'not_granted' | 'unavailable' | 'sans-images';

export type OperationFactice =
  | 'assets.upload'
  | 'assets.delete'
  | 'assets.list'
  | 'db.get'
  | 'db.set'
  | 'db.update'
  | 'db.delete'
  | 'db.acquire'
  | 'downloads.save'
  | 'lireTexte'
  | 'lireBlob';

export interface PanneFactice {
  code: string;
  message?: string;
  apresEffet?: boolean;
}

export interface EtatFactice {
  assets: { id: string; contentType: string; taille: number }[];
  docs: Record<string, unknown>;
}

export type ClaudeFactice = Claude & {
  lireTexte(url: string): Promise<string>;
  lireBlob(url: string): Promise<Blob>;
  journal(): readonly string[];
  inspecter(): EtatFactice;
  compterAppels(): number;
  appelsSample(): readonly AppelSample[];
};

export interface AppelSample {
  images: number;
  modelTier?: string;
  cache?: boolean;
}

export type ErreurSampleFactice =
  | 'rate_limited'
  | 'invalid_json'
  | 'not_granted'
  | 'session_expired'
  | 'upstream_error'
  | 'refused'
  | 'image_rejected';

const ERREURS_SAMPLE: readonly ErreurSampleFactice[] = [
  'rate_limited',
  'invalid_json',
  'not_granted',
  'session_expired',
  'upstream_error',
  'refused',
  'image_rejected',
];

const MESSAGES_SAMPLE: Record<Exclude<ErreurSampleFactice, 'invalid_json'>, string> = {
  rate_limited: 'Trop de demandes : réessayez dans un instant.',
  not_granted: "La capacité « sample » n'a pas été autorisée.",
  session_expired: "La session a expiré : rouvrez l'app.",
  upstream_error: 'Erreur côté Claude : réessayez plus tard.',
  refused: 'Claude a refusé de répondre.',
  image_rejected: 'Image refusée.',
};

export interface OptionsFactice {
  pannes?: {
    auAppel?: number;
    sur?: (op: OperationFactice, n: number, chemin?: string) => PanneFactice | null;
  };
  fromCache?: (chemin: string) => boolean;
  hasPendingWrites?: (chemin: string) => boolean;
  refusTelechargement?: 'declined' | 'host_unavailable' | 'rate_limited' | 'unavailable';
  capacites?: Partial<Record<NomCapacite, ModeCapaciteFactice>>;
  erreurs?: { sample?: ErreurSampleFactice };
  /** Délai simulé de sample ; un signal abandonné rejette en 'cancelled'. */
  delaiSampleMs?: number;
  /** null = modelTiers absent de limits(). Défaut : default, complex, quick. */
  modelTiers?: readonly string[] | null;
  maintenant?: () => number;
  reponsesSample?: (
    input: unknown,
    opts?: { images?: readonly Blob[]; modelTier?: string },
  ) => unknown;
}

const TYPES_ASSETS = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'video/mp4',
  'video/webm',
  'application/pdf',
  'font/woff2',
  'font/woff',
  'font/ttf',
  'font/otf',
  'text/csv',
  'text/markdown',
  'application/json',
  'text/plain',
  'text/css',
  'text/javascript',
]);

const EXTENSIONS_TELECHARGEMENT = new Set([
  'xlsx',
  'csv',
  'txt',
  'json',
  'md',
  'pdf',
  'png',
  'jpg',
  'jpeg',
  'svg',
  'zip',
]);

function erreur(code: string, message: string): Error & { code: string } {
  return Object.assign(new Error(message), { code });
}

function idHex(): string {
  const octets = new Uint8Array(16);
  crypto.getRandomValues(octets);
  return Array.from(octets, (o) => o.toString(16).padStart(2, '0')).join('');
}

function octetsTexte(valeur: unknown): number {
  return new TextEncoder().encode(JSON.stringify(valeur)).length;
}

interface AssetStocke {
  blob: Blob;
  contentType: string;
  createdAt: string;
}

interface Bail {
  holder: string;
  expiresAt: number;
  version: number;
}

type Donnees = Record<string, unknown>;

export function creerClaudeFactice(options: OptionsFactice = {}): ClaudeFactice {
  const maintenant = options.maintenant ?? Date.now;
  const assets = new Map<string, AssetStocke>();
  const docs = new Map<string, Donnees>();
  const baux = new Map<string, Bail>();
  const ecouteurs = new Map<string, Set<(snap: DocumentSnapshot) => void>>();

  const lignes: string[] = [];
  let appels = 0;
  let panneAuAppelFaite = false;

  // Chaque appel plateforme : compté, journalisé, éventuellement en panne (avant ou après son effet).
  async function passer<R>(
    op: OperationFactice,
    cible: string | undefined,
    effet: () => R | Promise<R>,
  ): Promise<R> {
    appels += 1;
    const n = appels;
    lignes.push(`${op}${cible ? ' ' + cible : ''}`);
    let panne: PanneFactice | null = null;
    if (options.pannes?.auAppel === n && !panneAuAppelFaite) {
      panneAuAppelFaite = true;
      panne = { code: 'unavailable' };
    } else if (options.pannes?.sur) {
      panne = options.pannes.sur(op, n, cible);
    }
    if (panne) {
      if (panne.apresEffet) await effet();
      throw erreur(panne.code, panne.message ?? 'panne injectée');
    }
    return effet();
  }

  const mode = (nom: NomCapacite): ModeCapaciteFactice => options.capacites?.[nom] ?? 'ok';

  // Refus au premier appel, comme la plateforme (jamais au use()).
  function garde(nom: NomCapacite): void {
    const m = mode(nom);
    if (m === 'not_granted') {
      throw erreur('not_granted', `La capacité « ${nom} » n'a pas été autorisée.`);
    }
    if (m === 'unavailable') {
      throw erreur('unavailable', `La capacité « ${nom} » est indisponible.`);
    }
  }

  function enAsync<A extends unknown[], R>(
    nom: NomCapacite,
    fn: (...a: A) => R | Promise<R>,
    op?: OperationFactice,
    cible?: (...a: A) => string | undefined,
  ) {
    return async (...a: A): Promise<R> => {
      garde(nom);
      if (!op) return fn(...a);
      return passer(op, cible?.(...a), () => fn(...a));
    };
  }

  // ---- assets ----
  function idDepuisRef(ref: string): string {
    return ref.startsWith('/_blob/') ? ref.slice('/_blob/'.length) : ref;
  }

  const assetsApi = {
    upload: enAsync(
      'assets',
      async (blob: Blob, opts?: Claude.assets.UploadOptions) => {
        const type = (opts?.type ?? blob.type).split(';')[0]?.trim() ?? '';
        if (!TYPES_ASSETS.has(type)) {
          throw erreur(
            'unsupported_type',
            `Type de fichier non accepté : « ${type || 'inconnu'} ».`,
          );
        }
        if (blob.size < 1) throw erreur('invalid_request', 'Le fichier est vide.');
        if (blob.size > L.assetMaxOctets) {
          throw erreur('too_large', 'Le fichier dépasse 20 Mio.');
        }
        if (assets.size >= L.assetsMaxFiles) {
          throw erreur('quota_or_state', 'Nombre maximal de fichiers atteint.');
        }
        let total = blob.size;
        for (const a of assets.values()) total += a.blob.size;
        if (total > L.assetsMaxBytes) {
          throw erreur('quota_or_state', "L'espace de rangement est plein.");
        }
        const id = idHex();
        assets.set(id, {
          blob,
          contentType: type,
          createdAt: new Date(maintenant()).toISOString(),
        });
        return { id, url: `/_blob/${id}`, sizeBytes: blob.size, contentType: type };
      },
      'assets.upload',
    ),
    list: enAsync(
      'assets',
      async () => {
        let bytes = 0;
        const liste: Claude.assets.Asset[] = [];
        for (const [id, a] of assets) {
          bytes += a.blob.size;
          liste.push({
            id,
            url: `/_blob/${id}`,
            contentType: a.contentType,
            sizeBytes: a.blob.size,
            createdAt: a.createdAt,
          });
        }
        return {
          assets: liste,
          usage: {
            files: liste.length,
            bytes,
            maxFiles: L.assetsMaxFiles,
            maxBytes: L.assetsMaxBytes,
          },
        };
      },
      'assets.list',
    ),
    delete: enAsync(
      'assets',
      async (ref: string) => ({ deleted: assets.delete(idDepuisRef(ref)) }),
      'assets.delete',
      (ref) => idDepuisRef(ref),
    ),
  } satisfies Claude.Assets;

  // ---- db ----
  function verifierChemin(chemin: string, pair: boolean): void {
    const segments = chemin.split('/').filter((s) => s.length > 0);
    if (segments.length === 0 || (segments.length % 2 === 0) !== pair) {
      throw new TypeError(
        pair
          ? `Un document exige un nombre pair de segments : « ${chemin} ».`
          : `Une collection exige un nombre impair de segments : « ${chemin} ».`,
      );
    }
  }

  function instantane(chemin: string): DocumentSnapshot {
    const donnees = docs.get(chemin);
    return {
      id: chemin.split('/').pop() ?? chemin,
      exists: donnees !== undefined,
      data: () => (donnees === undefined ? undefined : structuredClone(donnees)),
      metadata: {
        fromCache: options.fromCache?.(chemin) ?? false,
        hasPendingWrites: options.hasPendingWrites?.(chemin) ?? false,
      },
    };
  }

  function notifier(chemin: string): void {
    for (const rappel of ecouteurs.get(chemin) ?? []) rappel(instantane(chemin));
  }

  function ecrire(chemin: string, donnees: Donnees): void {
    if (octetsTexte(donnees) > L.dbDocMaxOctets) {
      throw erreur('invalid_argument', 'Le document dépasse 256 Kio.');
    }
    docs.set(chemin, structuredClone(donnees));
    notifier(chemin);
  }

  function reference(chemin: string): DocumentReference {
    return {
      id: chemin.split('/').pop() ?? chemin,
      path: chemin,
      get: enAsync(
        'db',
        () => instantane(chemin),
        'db.get',
        () => chemin,
      ),
      set: enAsync(
        'db',
        (d: Donnees) => ecrire(chemin, d),
        'db.set',
        () => chemin,
      ),
      update: enAsync(
        'db',
        (d: Donnees) => {
          if (!docs.has(chemin))
            throw erreur('invalid_argument', 'Le document à modifier est absent.');
          ecrire(chemin, { ...docs.get(chemin), ...d });
        },
        'db.update',
        () => chemin,
      ),
      delete: enAsync(
        'db',
        () => {
          docs.delete(chemin);
          baux.delete(chemin);
          notifier(chemin);
        },
        'db.delete',
        () => chemin,
      ),
      acquire: enAsync(
        'db',
        (opt: AcquireOptions) => {
          const t = maintenant();
          const actuel = baux.get(chemin);
          if (actuel && actuel.expiresAt > t && actuel.holder !== opt.holder) {
            return { acquired: false, holder: actuel.holder };
          }
          const bail = {
            holder: opt.holder,
            expiresAt: t + Math.min(600_000, Math.max(1_000, opt.ttlMs ?? 30_000)),
            version: (actuel?.version ?? 0) + 1,
          };
          baux.set(chemin, bail);
          if (opt.data) ecrire(chemin, opt.data);
          return {
            acquired: true,
            version: bail.version,
            expiresAt: new Date(bail.expiresAt).toISOString(),
            holder: bail.holder,
          };
        },
        'db.acquire',
        () => chemin,
      ),
      onSnapshot(next) {
        let ensemble = ecouteurs.get(chemin);
        if (!ensemble) ensemble = ecouteurs.set(chemin, new Set()).get(chemin)!;
        ensemble.add(next);
        queueMicrotask(() => {
          if (ensemble.has(next)) next(instantane(chemin));
        });
        return () => ensemble.delete(next);
      },
      collection: (sous) => collection(`${chemin}/${sous}`),
    };
  }

  function nonPris(): never {
    throw new Error('Requête non prise en charge par le factice.');
  }

  function collection(chemin: string): CollectionReference {
    verifierChemin(chemin, false);
    const prefixe = `${chemin}/`;
    const get = enAsync(
      'db',
      async () => {
        const chemins = [...docs.keys()].filter(
          (c) => c.startsWith(prefixe) && !c.slice(prefixe.length).includes('/'),
        );
        const liste = chemins.map(instantane);
        return {
          docs: liste,
          size: liste.length,
          empty: liste.length === 0,
          docChanges: () => [],
          metadata: { fromCache: false, hasPendingWrites: false },
        } satisfies QuerySnapshot;
      },
      'db.get',
      () => chemin,
    );
    const col: CollectionReference = {
      path: chemin,
      doc: (id) => reference(`${prefixe}${id ?? idHex()}`),
      add: enAsync('db', async (d: Donnees) => {
        const ref = reference(`${prefixe}${idHex()}`);
        ecrire(ref.path, d);
        return ref;
      }),
      where: nonPris,
      orderBy: nonPris,
      limit: nonPris,
      get,
      onSnapshot: nonPris,
    };
    return col;
  }

  const dbApi: DB = {
    doc(chemin: string) {
      verifierChemin(chemin, true);
      return reference(chemin);
    },
    collection,
  };

  // ---- sample ----
  const sansImages = mode('sample') === 'sans-images';

  const appelsSampleVus: AppelSample[] = [];

  function attendreSample(signal: AbortSignal | undefined): Promise<void> {
    const delai = options.delaiSampleMs ?? 0;
    if (delai <= 0) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const fin = () => {
        clearTimeout(minuteur);
        reject(erreur('cancelled', 'Appel annulé.'));
      };
      const minuteur = setTimeout(() => {
        signal?.removeEventListener('abort', fin);
        resolve();
      }, delai);
      signal?.addEventListener('abort', fin, { once: true });
    });
  }

  async function appelSample(
    input: Claude.sample.SampleInput,
    opts?: Claude.sample.SampleOptions,
  ): Promise<{ images: Blob[]; modelTier?: string }> {
    garde('sample');
    const images =
      opts?.images === undefined
        ? []
        : opts.images instanceof Blob
          ? [opts.images]
          : [...opts.images];
    appelsSampleVus.push({
      images: images.length,
      ...(opts?.modelTier !== undefined ? { modelTier: opts.modelTier } : {}),
      ...(typeof opts?.cache === 'boolean' ? { cache: opts.cache } : {}),
    });
    if (opts?.signal?.aborted) throw erreur('cancelled', 'Appel annulé.');
    await attendreSample(opts?.signal);
    const configuree = options.erreurs?.sample;
    if (configuree !== undefined && configuree !== 'invalid_json') {
      throw erreur(configuree, MESSAGES_SAMPLE[configuree]);
    }
    if (octetsTexte(input) > L.sampleMaxPromptBytes) {
      throw erreur('prompt_too_large', 'La demande dépasse la taille maximale.');
    }
    if (opts?.images !== undefined) {
      if (sansImages) {
        throw erreur('images_unavailable', "La lecture d'images n'est pas disponible.");
      }
      if (images.length > L.imagesMaxCount) {
        throw erreur('image_rejected', `Trop d'images (maximum ${L.imagesMaxCount}).`);
      }
    }
    if (configuree === 'invalid_json') {
      throw erreur('invalid_json', "La réponse n'est pas un JSON valide.");
    }
    return { images, ...(opts?.modelTier !== undefined ? { modelTier: opts.modelTier } : {}) };
  }

  const sampleBase = async (
    input: Claude.sample.SampleInput,
    opts?: Claude.sample.SampleOptions,
  ) => {
    const vu = await appelSample(input, opts);
    const reponse = options.reponsesSample ? options.reponsesSample(input, vu) : {};
    return {
      text: typeof reponse === 'string' ? reponse : JSON.stringify(reponse),
      truncated: false,
      modelTierApplied: 'default' as const,
    };
  };
  const sampleApi = Object.assign(sampleBase, {
    json: async (input: Claude.sample.SampleInput, opts?: Claude.sample.SampleOptions) => {
      const vu = await appelSample(input, opts);
      return (options.reponsesSample ? options.reponsesSample(input, vu) : {}) as unknown;
    },
    limits: enAsync('sample', async (): Promise<Claude.sample.SampleLimits> => ({
      maxPromptBytes: L.sampleMaxPromptBytes,
      ...(sansImages
        ? {}
        : {
            images: {
              maxCount: L.imagesMaxCount,
              maxInputBytes: L.imagesMaxInputBytes,
              mediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
            },
          }),
      ...(options.modelTiers === null
        ? {}
        : {
            modelTiers: [...(options.modelTiers ?? ['default', 'complex', 'quick'])] as NonNullable<
              Claude.sample.SampleLimits['modelTiers']
            >,
          }),
    })),
  });

  // ---- downloads ----
  const downloadsApi = {
    save: enAsync(
      'downloads',
      async (req: Claude.downloads.SaveRequest) => {
        if (options.refusTelechargement) {
          throw erreur(options.refusTelechargement, 'Téléchargement refusé.');
        }
        const extension = req.filename.split('.').pop()?.toLowerCase() ?? '';
        if (!req.filename.includes('.') || !EXTENSIONS_TELECHARGEMENT.has(extension)) {
          throw erreur('rejected_extension', `Extension refusée : « ${req.filename} ».`);
        }
        return { status: 'saved' as const };
      },
      'downloads.save',
      (req) => req.filename,
    ),
  };

  const capacites: Record<NomCapacite, unknown> = {
    sample: sampleApi,
    assets: assetsApi,
    db: dbApi,
    downloads: downloadsApi,
  };

  const claude = {
    use: async (nom: string) => {
      const cle = nom as NomCapacite;
      if (!(cle in capacites)) return null;
      return mode(cle) === 'null' ? null : capacites[cle];
    },
    lireTexte: (url: string): Promise<string> =>
      passer('lireTexte', idDepuisRef(url), async () => {
        const stocke = assets.get(idDepuisRef(url));
        if (!stocke) throw erreur('not_found', `Fichier introuvable : « ${url} ».`);
        return stocke.blob.text();
      }),
    lireBlob: (url: string): Promise<Blob> =>
      passer('lireBlob', idDepuisRef(url), async () => {
        const stocke = assets.get(idDepuisRef(url));
        if (!stocke) throw erreur('not_found', `Fichier introuvable : « ${url} ».`);
        return stocke.blob;
      }),
    journal: (): readonly string[] => [...lignes],
    compterAppels: (): number => appels,
    appelsSample: (): readonly AppelSample[] => [...appelsSampleVus],
    inspecter: (): EtatFactice => ({
      assets: [...assets].map(([id, a]) => ({
        id,
        contentType: a.contentType,
        taille: a.blob.size,
      })),
      docs: structuredClone(Object.fromEntries(docs)),
    }),
    toString: () => MARQUEUR_FACTICE,
  };
  return claude as unknown as ClaudeFactice;
}

export function optionsDepuisUrl(recherche: string): OptionsFactice {
  const params = new URLSearchParams(recherche);
  const options: OptionsFactice = {};
  const capacites: Partial<Record<NomCapacite, ModeCapaciteFactice>> = {};
  const cap = params.get('cap');
  if (cap === 'aucune') {
    for (const nom of ['sample', 'assets', 'db', 'downloads'] as const) capacites[nom] = 'null';
  } else if (cap) {
    for (const jeton of cap.split(',').map((j) => j.trim())) {
      if (jeton === 'sans-sample') capacites.sample = 'null';
      else if (jeton === 'sans-assets') capacites.assets = 'null';
      else if (jeton === 'sans-db') capacites.db = 'null';
      else if (jeton === 'sans-downloads') capacites.downloads = 'null';
      else if (jeton === 'sans-images' && capacites.sample !== 'null') {
        capacites.sample = 'sans-images';
      }
    }
    // « sans-sample » prime sur « sans-images », quel que soit l'ordre.
    if (cap.split(',').some((j) => j.trim() === 'sans-sample')) capacites.sample = 'null';
  }
  const err = params.get('erreur');
  if (err === 'not_granted') {
    for (const nom of ['sample', 'assets', 'db', 'downloads'] as const) {
      capacites[nom] = 'not_granted';
    }
  } else if (err !== null && (ERREURS_SAMPLE as readonly string[]).includes(err)) {
    options.erreurs = { sample: err as ErreurSampleFactice };
  }
  if (Object.keys(capacites).length > 0) options.capacites = capacites;
  return options;
}
