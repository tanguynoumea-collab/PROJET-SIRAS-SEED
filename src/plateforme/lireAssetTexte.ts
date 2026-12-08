// Relecture d'un asset texte rangé : seule URL racine servie par claude.ai, « /_blob/ ».
// Un 404 ou une page HTML servie en 200 (repli de l'application) veut dire : fichier absent.
// Un fetch rejeté (réseau coupé) est une panne passagère : « injoignable ».
// Tout autre statut non ok (5xx, etc.) est une panne passagère : jamais confondue avec une absence.

function introuvable(): Error & { code: string } {
  return Object.assign(new Error('Fichier rangé introuvable.'), { code: 'introuvable' });
}

function injoignable(statut: number): Error & { code: string; statut: number } {
  return Object.assign(new Error('Fichier rangé momentanément injoignable.'), {
    code: 'injoignable',
    statut,
  });
}

export function lireAssetTexteReel(fetchImpl: typeof fetch): (id: string) => Promise<string> {
  return async (id) => {
    let r: Response;
    try {
      r = await fetchImpl('/_blob/' + id, { cache: 'no-store' });
    } catch (e) {
      throw Object.assign(injoignable(0), { cause: e });
    }
    if (r.status === 404) throw introuvable();
    if (!r.ok) throw injoignable(r.status);
    const type = r.headers.get('content-type') ?? '';
    if (/text\/html/i.test(type)) throw introuvable();
    return r.text();
  };
}
