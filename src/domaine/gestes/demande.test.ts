import { describe, expect, it, vi } from 'vitest';
import type { ContexteGeste, ResultatGeste } from './types';

const marque = (nom: string): ResultatGeste => ({ nom }) as unknown as ResultatGeste;

vi.mock('./controlerTri', () => ({ controlerTri: vi.fn(() => marque('tri')) }));
vi.mock('./controlerCloture', () => ({ controlerCloture: vi.fn(() => marque('cloture')) }));
vi.mock('./controlerTest', () => ({ controlerTest: vi.fn(() => marque('test')) }));
vi.mock('./controlerAnnulationCloture', () => ({
  controlerAnnulationCloture: vi.fn(() => marque('annulation')),
}));

import { controlerDemande, type DemandeGeste } from './demande';
import { controlerTri } from './controlerTri';
import { controlerCloture } from './controlerCloture';
import { controlerTest } from './controlerTest';
import { controlerAnnulationCloture } from './controlerAnnulationCloture';

const ctx = { fictif: true } as unknown as ContexteGeste;

describe('controlerDemande', () => {
  it.each([
    ['tri', controlerTri, 'tri'],
    ['masse_triee', controlerTri, 'tri'],
    ['cloture', controlerCloture, 'cloture'],
    ['annulation_cloture', controlerAnnulationCloture, 'annulation'],
    ['test', controlerTest, 'test'],
  ] as const)(
    'route %s vers son contrôleur avec la saisie et le contexte',
    (type, controleur, nom) => {
      const saisie = { lot: 'LOT-FICTIF' };
      const demande = { type, saisie } as unknown as DemandeGeste;
      expect(controlerDemande(demande, ctx)).toEqual(marque(nom));
      expect(controleur).toHaveBeenCalledWith(saisie, ctx);
    },
  );
});
