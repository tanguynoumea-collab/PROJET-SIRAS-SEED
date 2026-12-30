// Ce qu'un refus laisse en attente dans les stores d'espèce et de geste, et la raison qui empêche
// d'ouvrir une autre saisie (10.1 D-01, D-04). Lecture seule : la garde est dans les stores.
// Les sélecteurs ne rendent que des valeurs stables ; un objet neuf ferait boucler Zustand.
import { baseStore, useEtatBase } from './baseStore';
import { especeEnAttente, MESSAGE_A_VERIFIER, useEspece } from './especeStore';
import { gesteEnAttente, MESSAGE_LOT_DEPLACE, useGeste } from './gesteStore';
import {
  MESSAGE_ATTENDRE_ECRITURE,
  MESSAGE_BASE_A_RELIRE,
  MESSAGE_REFUS_EN_ATTENTE,
} from './messages';

export interface RefusEnAttente {
  genre: 'espece' | 'geste';
  ligne: number;
  message: string;
  incertaine: boolean;
  /** Mémorisé à l'ouverture, jamais relu à la ligne : elle peut porter autre chose. */
  nom: string | null;
  /** Base prête, et la ligne ne porte plus ce lot ou cette espèce. */
  ficheDisparue: boolean;
}

function useEspeceEnAttente(): RefusEnAttente | null {
  const etat = useEtatBase();
  const edition = useEspece((s) => s.edition);
  const dernierResultat = useEspece((s) => s.dernierResultat);
  const enCours = useEspece((s) => s.enregistrementEnCours);
  const incertaine = useEspece((s) => s.bloqueJusquaRelecture);
  const messageIncertain = useEspece((s) => s.messageIncertain);
  if (enCours || edition === null || dernierResultat === null) return null;
  if (!especeEnAttente({ edition, dernierResultat })) return null;

  const { ligne, origine } = edition;
  const ficheDisparue =
    etat.statut === 'pret' &&
    !etat.base.classeurV2.attributsEspeces.some(
      (a) => a.ligne === ligne && a.code === origine.code && a.espece === origine.espece,
    );
  const refus = ficheDisparue ? MESSAGE_A_VERIFIER : dernierResultat.message;
  return {
    genre: 'espece',
    ligne,
    message: incertaine ? (messageIncertain ?? dernierResultat.message) : refus,
    incertaine,
    nom: origine.espece,
    ficheDisparue,
  };
}

function useGesteEnAttente(): RefusEnAttente | null {
  const etat = useEtatBase();
  const geste = useGeste((s) => s.geste);
  const nom = useGeste((s) => s.lotGeste);
  const dernierResultat = useGeste((s) => s.dernierResultat);
  const enCours = useGeste((s) => s.enregistrementEnCours);
  const incertaine = useGeste((s) => s.bloqueJusquaRelecture);
  const messageIncertain = useGeste((s) => s.messageIncertain);
  if (enCours || geste === null || dernierResultat === null) return null;
  if (!gesteEnAttente({ geste, dernierResultat })) return null;

  const { ligne } = geste;
  const ficheDisparue =
    etat.statut === 'pret' && etat.vue.parLigne.get(ligne)?.lot.identifiant !== nom;
  const refus = ficheDisparue ? MESSAGE_LOT_DEPLACE : dernierResultat.message;
  return {
    genre: 'geste',
    ligne,
    message: incertaine ? (messageIncertain ?? dernierResultat.message) : refus,
    incertaine,
    nom,
    ficheDisparue,
  };
}

/** Zéro, un ou deux refus, l'espèce d'abord. */
export function useRefusEnAttente(): RefusEnAttente[] {
  const espece = useEspeceEnAttente();
  const geste = useGesteEnAttente();
  return [espece, geste].filter((r) => r !== null);
}

/** Pourquoi une saisie ne peut pas s'ouvrir ; `null` : elle le peut. */
export function useRaisonVerrou(): string | null {
  const refus = useRefusEnAttente();
  // Le verrou d'onglet est rendu un instant avant le résultat : l'état des stores compte aussi.
  const verrouPris = baseStore((s) => s.ecritureEnCours !== null);
  const especeEnCours = useEspece((s) => s.enregistrementEnCours);
  const gesteEnCours = useGeste((s) => s.enregistrementEnCours);
  if (verrouPris || especeEnCours || gesteEnCours) return MESSAGE_ATTENDRE_ECRITURE;
  if (refus.some((r) => r.incertaine)) return MESSAGE_BASE_A_RELIRE;
  return refus.length > 0 ? MESSAGE_REFUS_EN_ATTENTE : null;
}
