// Relecture d'un asset texte rangé : seule URL racine servie par claude.ai, « /_blob/ ».
// Un 404 ou une page HTML (repli de l'application) veut dire : fichier absent.

function introuvable(): Error & { code: string } {
  return Object.assign(new Error('Fichier rangé introuvable.'), { code: 'introuvable' });
}

export function lireAssetTexteReel(fetchImpl: typeof fetch): (id: string) => Promise<string> {
  return async (id) => {
    const r = await fetchImpl('/_blob/' + id, { cache: 'no-store' });
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || /text\/html/i.test(type)) throw introuvable();
    return r.text();
  };
}
