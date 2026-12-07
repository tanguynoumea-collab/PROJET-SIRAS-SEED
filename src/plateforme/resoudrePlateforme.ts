import { lireAssetBlobReel } from './lireAssetBlob';
import { lireAssetTexteReel } from './lireAssetTexte';
import { NOMS_CAPACITES } from './types';
import type { EtatCapacite, NomCapacite, Plateforme } from './types';

export interface EnvResolution {
  dev: boolean;
  claude: Claude | undefined;
  chargerFactice: () => Promise<Claude>;
  delaiSondeMs?: number;
  fetchImpl?: typeof fetch;
}

const DELAI_SONDE_DEFAUT_MS = 5000;

function codeDe(erreur: unknown): string | undefined {
  if (typeof erreur === 'object' && erreur !== null && 'code' in erreur) {
    const code = (erreur as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function messageDe(erreur: unknown): string {
  if (erreur instanceof Error) return erreur.message;
  if (typeof erreur === 'object' && erreur !== null && 'message' in erreur) {
    return String((erreur as { message?: unknown }).message);
  }
  return String(erreur);
}

class DelaiDepasse extends Error {}

function avecDelai<T>(promesse: Promise<T>, delaiMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const minuteur = setTimeout(() => reject(new DelaiDepasse('délai dépassé')), delaiMs);
    promesse.then(
      (v) => {
        clearTimeout(minuteur);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(minuteur);
        reject(e instanceof Error || typeof e === 'object' ? e : new Error(String(e)));
      },
    );
  });
}

function etat(nom: NomCapacite, statut: EtatCapacite['statut'], detail?: string): EtatCapacite {
  return detail === undefined ? { nom, statut } : { nom, statut, detail };
}

function etatDepuisErreur(nom: NomCapacite, erreur: unknown): EtatCapacite {
  if (erreur instanceof DelaiDepasse) {
    return etat(nom, 'indisponible', 'La plateforme ne répond pas (délai dépassé).');
  }
  const code = codeDe(erreur);
  if (code === 'not_granted') {
    return etat(nom, 'refusee', `Autorisation refusée (not_granted) : ${messageDe(erreur)}`);
  }
  return etat(
    nom,
    'indisponible',
    `Capacité indisponible (${code ?? 'inconnu'}) : ${messageDe(erreur)}`,
  );
}

function plateformeVide(mode: Plateforme['mode']): Plateforme {
  const capacites = Object.fromEntries(
    NOMS_CAPACITES.map((nom) => [nom, etat(nom, 'absente', 'Hors claude.ai : aucune capacité.')]),
  ) as Record<NomCapacite, EtatCapacite>;
  return {
    mode,
    capacites,
    sample: null,
    assets: null,
    db: null,
    downloads: null,
    lireAssetTexte: null,
    lireAssetBlob: null,
    limitesSample: null,
  };
}

export async function resoudreAvec(env: EnvResolution): Promise<Plateforme> {
  let claude = env.claude;
  let mode: Plateforme['mode'] = 'reel';
  if (!claude) {
    if (!env.dev) return plateformeVide('hors-claude');
    try {
      claude = await env.chargerFactice();
      mode = 'factice';
    } catch {
      return plateformeVide('hors-claude');
    }
  }
  const delai = env.delaiSondeMs ?? DELAI_SONDE_DEFAUT_MS;
  const c = claude;
  const resultat = plateformeVide(mode);
  const capacites: Record<NomCapacite, EtatCapacite> = { ...resultat.capacites };
  const sortie = { ...resultat, capacites } as { -readonly [K in keyof Plateforme]: Plateforme[K] };

  // Résolution d'une capacité : use() puis sonde en lecture seule.
  async function resoudre<K extends NomCapacite>(
    nom: K,
    sonde: (objet: NonNullable<ClaudeCapabilityMap[K]>) => Promise<EtatCapacite | null>,
  ): Promise<NonNullable<ClaudeCapabilityMap[K]> | null> {
    try {
      const objet = await avecDelai(c.use(nom), delai);
      if (!objet) {
        capacites[nom] = etat(nom, 'absente', 'Capacité non servie par claude.ai.');
        return null;
      }
      const defaut = await sonde(objet as NonNullable<ClaudeCapabilityMap[K]>);
      if (defaut) {
        capacites[nom] = defaut;
        return null;
      }
      capacites[nom] = etat(nom, 'disponible');
      return objet as NonNullable<ClaudeCapabilityMap[K]>;
    } catch (e) {
      capacites[nom] = etatDepuisErreur(nom, e);
      return null;
    }
  }

  async function sonder(
    nom: NomCapacite,
    appel: () => Promise<unknown>,
  ): Promise<EtatCapacite | null> {
    try {
      await avecDelai(appel(), delai);
      return null;
    } catch (e) {
      return etatDepuisErreur(nom, e);
    }
  }

  if (mode === 'reel') {
    const fetchReel = env.fetchImpl ?? ((...a: Parameters<typeof fetch>) => globalThis.fetch(...a));
    sortie.lireAssetTexte = lireAssetTexteReel(fetchReel);
    sortie.lireAssetBlob = lireAssetBlobReel(fetchReel);
  } else {
    const lecteur = (c as { lireTexte?: (url: string) => Promise<string> }).lireTexte;
    if (lecteur) sortie.lireAssetTexte = (id) => lecteur('/_blob/' + id);
    const lecteurBlob = (c as { lireBlob?: (url: string) => Promise<Blob> }).lireBlob;
    if (typeof lecteurBlob === 'function')
      sortie.lireAssetBlob = (id) => lecteurBlob('/_blob/' + id);
  }

  sortie.assets = await resoudre('assets', (a) => sonder('assets', () => a.list()));
  sortie.db = await resoudre('db', (d) => sonder('db', () => d.doc('app/sonde').get()));
  sortie.downloads = await resoudre('downloads', () => Promise.resolve(null));
  sortie.sample = await resoudre('sample', async (s) => {
    try {
      const limites = await avecDelai(s.limits(), delai);
      if (!limites.images) {
        return etat(
          'sample',
          'indisponible',
          "La lecture des images n'est pas déclarée (images_unavailable).",
        );
      }
      sortie.limitesSample = {
        maxPromptBytes: limites.maxPromptBytes,
        imagesMax: limites.images.maxCount,
        modelTiers: limites.modelTiers ?? null,
      };
      return null;
    } catch (e) {
      return etatDepuisErreur('sample', e);
    }
  });
  return sortie;
}

let memo: Promise<Plateforme> | null = null;

export function resoudrePlateforme(): Promise<Plateforme> {
  memo ??= resoudreAvec({
    dev: import.meta.env.DEV,
    claude: (globalThis as { claude?: Claude }).claude,
    chargerFactice: import.meta.env.DEV
      ? () => import('./factice/installer').then((m) => m.installerFactice())
      : () => Promise.reject(new Error('factice absent en production')),
  });
  return memo;
}
