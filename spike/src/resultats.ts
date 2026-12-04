export type Statut = 'PASS' | 'FAIL' | 'ERREUR';

interface ResultatTest {
  statut: Statut;
  mesures: Record<string, unknown>;
  horodatage: string;
  version: number;
  ua: string;
}

const enMemoire: Record<string, ResultatTest> = {};

function afficher(): void {
  const json = JSON.stringify({ maj: new Date().toISOString(), tests: enMemoire }, null, 2);
  const zone = document.getElementById('json-resultats') as HTMLTextAreaElement | null;
  if (zone) zone.value = json;
  const liste = document.getElementById('statuts');
  if (liste) {
    liste.replaceChildren(
      ...Object.entries(enMemoire).map(([id, r]) => {
        const li = document.createElement('li');
        li.className = r.statut;
        li.textContent = `${id} : ${r.statut}`;
        return li;
      }),
    );
  }
}

export function code(e: unknown): string {
  const c = (e as { code?: unknown } | null)?.code;
  return typeof c === 'string' ? c : 'inconnu';
}

export async function enregistrerResultat(
  id: string,
  statut: Statut,
  mesures: Record<string, unknown>,
): Promise<void> {
  const entree: ResultatTest = {
    statut,
    mesures,
    horodatage: new Date().toISOString(),
    version: __SPIKE_VERSION__,
    ua: navigator.userAgent,
  };
  enMemoire[id] = entree;
  afficher();
  try {
    const db = await window.claude.use('db');
    if (!db) throw new Error('db indisponible');
    const ref = db.doc('spike/resultats');
    const snap = await ref.get();
    const existant = (snap.exists ? snap.data() : undefined) as
      { tests?: Record<string, ResultatTest> } | undefined;
    const tests = { ...(existant?.tests ?? {}), [id]: entree };
    await ref.set({ maj: new Date().toISOString(), tests });
  } catch (e) {
    mesures['_db_resultats'] = `non écrit (${code(e)})`;
    afficher();
  }
}

export function installerZoneJson(parent: HTMLElement): void {
  const zone = document.createElement('textarea');
  zone.id = 'json-resultats';
  zone.readOnly = true;
  const bouton = document.createElement('button');
  bouton.textContent = 'Copier le JSON';
  bouton.addEventListener('click', () => {
    zone.select();
    void navigator.clipboard?.writeText(zone.value).catch(() => document.execCommand('copy'));
  });
  const liste = document.createElement('ul');
  liste.id = 'statuts';
  parent.append(liste, bouton, zone);
  afficher();
}
