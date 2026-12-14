import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { detecterAnomalies } from '../../src/domaine/v1/anomalies/detecterAnomalies';
import { lireClasseur } from '../../src/domaine/v1/xlsx/lecture';
import { CHEMIN_VRAI_CLASSEUR, vraiClasseurPresent } from '../fixtures/chemins';

const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex');

// Lecture seule : la source n'est jamais modifiée.
describe.skipIf(!vraiClasseurPresent())('anomalies du vrai classeur', () => {
  it('compte 2031 masses triées à 0, lignes plausibles, source intacte', async () => {
    const avant = readFileSync(CHEMIN_VRAI_CLASSEUR);
    const empreinte = sha(avant);
    const classeur = await lireClasseur(new Uint8Array(avant));
    const anomalies = detecterAnomalies(classeur);

    const zero = anomalies.filter((a) => a.categorie === 'masse_triee_zero').length;
    console.log(`masse_triee_zero : ${zero}`);
    expect(zero).toBe(2031);
    const combines = anomalies.filter((a) => a.categorie === 'clients_combines').length;
    console.log(`clients_combines : ${combines}`);
    expect(combines).toBeGreaterThanOrEqual(60);
    expect(
      anomalies.some((a) => a.categorie === 'client_casse' && a.valeurEnCause === 'routine'),
    ).toBe(true);
    expect(anomalies.every((a) => a.ligneExcel >= 2 && a.ligneExcel <= 2994)).toBe(true);
    expect(sha(readFileSync(CHEMIN_VRAI_CLASSEUR))).toBe(empreinte);
  });
});
