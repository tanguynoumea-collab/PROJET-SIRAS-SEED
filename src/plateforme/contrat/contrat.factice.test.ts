import { describe, expect, it } from 'vitest';
import { creerClaudeFactice } from '../factice/creerClaudeFactice';
import { casContrat, executerSuite } from './suiteContrat';

describe('suite de contrat contre le factice', () => {
  it('les 11 cas passent', async () => {
    const factice = creerClaudeFactice();
    const resultats = await executerSuite(factice, { lireTexte: factice.lireTexte });
    expect(resultats).toHaveLength(11);
    expect(casContrat).toHaveLength(11);
    for (const r of resultats)
      expect(r, `${r.id} : ${r.message ?? ''}`).toMatchObject({ statut: 'PASS' });
  });
});
