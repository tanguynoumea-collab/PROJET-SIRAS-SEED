import { describe, expect, it } from 'vitest';
import { creerClaudeFactice } from '../factice/creerClaudeFactice';
import { casContrat, executerSuite } from './suiteContrat';

describe('suite de contrat contre le factice', () => {
  it('les 10 cas passent', async () => {
    const factice = creerClaudeFactice();
    const resultats = await executerSuite(factice, { lireTexte: factice.lireTexte });
    expect(resultats).toHaveLength(10);
    expect(casContrat).toHaveLength(10);
    for (const r of resultats)
      expect(r, `${r.id} : ${r.message ?? ''}`).toMatchObject({ statut: 'PASS' });
  });
});
