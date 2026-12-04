// Suite de contrat unique : jouée contre le factice (Vitest) et contre le réel (écran de diagnostic).
// Aucun import de framework de test : un cas lève une Error s'il échoue.

export interface OutilsContrat {
  lireTexte(url: string): Promise<string>;
}

export interface CasContrat {
  id: string;
  titre: string;
  executer(claude: Claude, outils: OutilsContrat): Promise<void>;
}

export interface ResultatCas {
  id: string;
  titre: string;
  statut: 'PASS' | 'FAIL';
  message?: string;
}

function verifier(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

async function exiger<K extends 'assets' | 'db' | 'sample'>(claude: Claude, nom: K) {
  const objet = await claude.use(nom);
  if (!objet) throw new Error(`Capacité « ${nom} » absente.`);
  return objet as NonNullable<ClaudeCapabilityMap[K]>;
}

function codeDe(e: unknown): string | undefined {
  return typeof e === 'object' && e !== null ? (e as { code?: string }).code : undefined;
}

async function rejetteAvec(promesse: Promise<unknown>): Promise<unknown> {
  try {
    await promesse;
  } catch (e) {
    return e;
  }
  throw new Error("L'appel aurait dû être refusé.");
}

export const casContrat: readonly CasContrat[] = [
  {
    id: 'C1',
    titre: 'Un classeur xlsx est refusé (unsupported_type)',
    async executer(claude) {
      const assets = await exiger(claude, 'assets');
      const blob = new Blob(['x'], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      let cree: string | null = null;
      try {
        const e = await rejetteAvec(
          assets.upload(blob).then((r) => {
            cree = r.id;
          }),
        );
        verifier(codeDe(e) === 'unsupported_type', `Code reçu : ${String(codeDe(e))}`);
      } finally {
        if (cree) await assets.delete(cree);
      }
    },
  },
  {
    id: 'C2',
    titre: 'Un texte rangé se relit à l’identique',
    async executer(claude, outils) {
      const assets = await exiger(claude, 'assets');
      const texte = 'bonjour SIRAS : graines, é, ç';
      const r = await assets.upload(new Blob([texte], { type: 'text/plain' }));
      try {
        verifier(r.id.length === 32, `Identifiant de ${r.id.length} caractères au lieu de 32.`);
        verifier(r.url === `/_blob/${r.id}`, `URL inattendue : ${r.url}`);
        verifier((await outils.lireTexte(r.url)) === texte, 'Le texte relu est différent.');
      } finally {
        await assets.delete(r.id);
      }
    },
  },
  {
    id: 'C3',
    titre: 'La suppression est idempotente',
    async executer(claude) {
      const assets = await exiger(claude, 'assets');
      const r = await assets.upload(new Blob(['a'], { type: 'text/plain' }));
      let supprime = false;
      try {
        verifier((await assets.delete(r.id)).deleted === true, 'Première suppression refusée.');
        supprime = true;
        verifier(
          (await assets.delete(r.id)).deleted === false,
          'Seconde suppression non idempotente.',
        );
      } finally {
        if (!supprime) await assets.delete(r.id);
      }
    },
  },
  {
    id: 'C4',
    titre: 'Un chemin db à nombre impair de segments lève TypeError',
    async executer(claude) {
      const db = await exiger(claude, 'db');
      try {
        db.doc('spike');
      } catch (e) {
        verifier((e as { name?: string }).name === 'TypeError', 'Erreur autre que TypeError.');
        return;
      }
      throw new Error('Le chemin impair aurait dû être refusé.');
    },
  },
  {
    id: 'C5',
    titre: 'Un document db fait l’aller-retour',
    async executer(claude) {
      const db = await exiger(claude, 'db');
      const ref = db.doc('diagnostic/contrat-essai');
      try {
        await ref.set({ valeur: 42, texte: 'ok' });
        const snap = await ref.get();
        const donnees = snap.data();
        verifier(
          snap.exists && donnees?.valeur === 42 && donnees.texte === 'ok',
          'Données relues différentes.',
        );
      } finally {
        await ref.delete();
      }
    },
  },
  {
    id: 'C6',
    titre: 'Un bail déjà pris est refusé à un second détenteur',
    async executer(claude) {
      const db = await exiger(claude, 'db');
      const ref = db.doc('diagnostic/contrat-bail');
      const suffixe = Math.random().toString(36).slice(2, 8);
      try {
        const a = await ref.acquire({ holder: `contrat-a-${suffixe}`, ttlMs: 30_000 });
        verifier(a.acquired === true, 'Le premier détenteur aurait dû obtenir le bail.');
        const b = await ref.acquire({ holder: `contrat-b-${suffixe}`, ttlMs: 30_000 });
        verifier(b.acquired === false, 'Le second détenteur ne devrait pas obtenir le bail.');
      } finally {
        await ref.delete();
      }
    },
  },
  {
    id: 'C7',
    titre: 'sample.limits() annonce une taille de requête',
    async executer(claude) {
      const sample = await exiger(claude, 'sample');
      const limites = await sample.limits();
      verifier(limites.maxPromptBytes > 0, 'maxPromptBytes doit être positif.');
    },
  },
];

export async function executerSuite(
  claude: Claude,
  outils: OutilsContrat = { lireTexte: (url) => fetch(url).then((r) => r.text()) },
): Promise<ResultatCas[]> {
  const resultats: ResultatCas[] = [];
  for (const cas of casContrat) {
    try {
      await cas.executer(claude, outils);
      resultats.push({ id: cas.id, titre: cas.titre, statut: 'PASS' });
    } catch (e) {
      resultats.push({
        id: cas.id,
        titre: cas.titre,
        statut: 'FAIL',
        message: e instanceof Error ? e.message : String(e),
      });
    }
  }
  return resultats;
}
