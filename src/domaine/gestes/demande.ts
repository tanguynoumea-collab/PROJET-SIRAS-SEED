// Demande de geste et son contrôleur : la seule correspondance type de geste -> contrôleur,
// partagée par le store (contrôle en direct) et par l'enregistrement (07.1 D-25).
import { controlerAnnulationCloture } from './controlerAnnulationCloture';
import { controlerCloture } from './controlerCloture';
import { controlerTest } from './controlerTest';
import { controlerTri } from './controlerTri';
import type {
  ContexteGeste,
  ResultatGeste,
  SaisieAnnulationCloture,
  SaisieCloture,
  SaisieTest,
  SaisieTri,
} from './types';

export type DemandeGeste =
  | { type: 'tri' | 'masse_triee'; saisie: SaisieTri }
  | { type: 'cloture'; saisie: SaisieCloture }
  | { type: 'annulation_cloture'; saisie: SaisieAnnulationCloture }
  | { type: 'test'; saisie: SaisieTest };

export function controlerDemande(demande: DemandeGeste, ctx: ContexteGeste): ResultatGeste {
  switch (demande.type) {
    case 'tri':
    case 'masse_triee':
      return controlerTri(demande.saisie, ctx);
    case 'cloture':
      return controlerCloture(demande.saisie, ctx);
    case 'annulation_cloture':
      return controlerAnnulationCloture(demande.saisie, ctx);
    case 'test':
      return controlerTest(demande.saisie, ctx);
    default: {
      const jamais: never = demande;
      return jamais;
    }
  }
}
