import { afterEach, describe, expect, it, vi } from 'vitest';
import { creerClaudeFactice } from '../factice/creerClaudeFactice';
import { casContrat, executerSuite } from './suiteContrat';

const c8 = casContrat.find((c) => c.id === 'C8')!;
const outils = { lireTexte: async () => '' };

describe('suite de contrat contre le factice', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('les 11 cas passent', async () => {
    const factice = creerClaudeFactice();
    const resultats = await executerSuite(factice, { lireTexte: factice.lireTexte });
    expect(resultats).toHaveLength(11);
    expect(casContrat).toHaveLength(11);
    for (const r of resultats)
      expect(r, `${r.id} : ${r.message ?? ''}`).toMatchObject({ statut: 'PASS' });
  });

  it("C8 tolère un serveur un peu en retard sur l'horloge locale (aller-retour lent)", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-14T00:00:00Z'));
    // Serveur 250 ms en retard : expiresAt - Date.now() après l'appel tomberait sous 900 ms.
    const factice = creerClaudeFactice({ maintenant: () => Date.now() - 250 });
    await expect(c8.executer(factice, outils)).resolves.toBeUndefined();
  });

  it("C8 échoue si le plancher de 1 000 ms n'est pas appliqué", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-14T00:00:00Z'));
    // Serveur qui accorderait 500 ms : simulé par une horloge 500 ms en retard.
    const factice = creerClaudeFactice({ maintenant: () => Date.now() - 500 });
    await expect(c8.executer(factice, outils)).rejects.toThrow(/Échéance trop proche/);
  });
});
