// Relecture d'un asset image rangé : même origine, « /_blob/<id> ». Un 404 ou une page HTML
// (repli de l'application) veut dire : fichier absent.

function introuvable(): Error & { code: string } {
  return Object.assign(new Error('Fichier rangé introuvable.'), { code: 'introuvable' });
}

export function lireAssetBlobReel(fetchImpl: typeof fetch): (id: string) => Promise<Blob> {
  return async (id) => {
    const r = await fetchImpl('/_blob/' + id, { cache: 'no-store' });
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || /text\/html/i.test(type)) throw introuvable();
    return r.blob();
  };
}
