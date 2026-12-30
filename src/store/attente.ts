// Ce qu'un refus laisse en attente dans les stores d'espèce, de geste et de sortie, et la raison qui
// empêche d'ouvrir une autre saisie (10.1 D-01, D-04 ; 10.1.1 D-03, D-04). Lecture seule : la garde est dans les stores.
// Les sélecteurs ne rendent que des valeurs stables ; un objet neuf ferait boucler Zustand.
import { cleIdentifiant } from '../domaine/stock/identifiant';
import { baseStore, useEtatBase } from './baseStore';
import { especeEnAttente, MESSAGE_A_VERIFIER, useEspece } from './especeStore';
import { gesteEnAttente, MESSAGE_LOT_DEPLACE, useGeste } from './gesteStore';
import {
  MESSAGE_ATTENDRE_ECRITURE,
  MESSAGE_BASE_A_RELIRE,
  MESSAGE_REFUS_EN_ATTENTE,
} from './messages';
import { lotSortieEnAttente, useSorties } from './sortiesStore';

export interface RefusEnAttente {
  genre: 'espece' | 'geste' | 'sortie';
  /** Ligne de la fiche ; `null` pour une sortie, qui se reprend sur l'écran Sorties. */
  ligne: number | null;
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

function useSortieEnAttente(): RefusEnAttente | null {
  const lot = useSorties(lotSortieEnAttente);
  const lotSaisi = useSorties((s) => s.formulaire.lot);
  const dernierResultat = useSorties((s) => s.dernierResultat);
  const bloque = useSorties((s) => s.bloqueJusquaRelecture);
  const messageIncertain = useSorties((s) => s.messageIncertain);
  if (lot === null || dernierResultat === null) return null;
  const { message } = dernierResultat;
  // Le blocage peut venir d'une annulation : seul le message dit que c'est cette sortie.
  const incertaine = bloque && message === messageIncertain;
  // Lot changé à la main depuis le refus : nommer l'ancien contredirait le formulaire.
  const nom = incertaine || cleIdentifiant(lotSaisi) === cleIdentifiant(lot) ? lot : null;
  return { genre: 'sortie', ligne: null, message, incertaine, nom, ficheDisparue: false };
}

/** Les refus en attente : l'espèce, le geste, puis la sortie. */
export function useRefusEnAttente(): RefusEnAttente[] {
  const espece = useEspeceEnAttente();
  const geste = useGesteEnAttente();
  const sortie = useSortieEnAttente();
  return [espece, geste, sortie].filter((r) => r !== null);
}

/** Pourquoi un geste ou une fiche espèce ne peut pas s'ouvrir ; `null` : ils le peuvent. */
export function useRaisonVerrou(): string | null {
  // Une sortie refusée ne bloque que les sorties (10.1.1 D-04).
  const refus = useRefusEnAttente().filter((r) => r.genre !== 'sortie');
  // Le verrou d'onglet est rendu un instant avant le résultat : l'état des stores compte aussi.
  const verrouPris = baseStore((s) => s.ecritureEnCours !== null);
  const especeEnCours = useEspece((s) => s.enregistrementEnCours);
  const gesteEnCours = useGeste((s) => s.enregistrementEnCours);
  if (verrouPris || especeEnCours || gesteEnCours) return MESSAGE_ATTENDRE_ECRITURE;
  if (refus.some((r) => r.incertaine)) return MESSAGE_BASE_A_RELIRE;
  return refus.length > 0 ? MESSAGE_REFUS_EN_ATTENTE : null;
}

/** Pourquoi une sortie ne peut pas s'ouvrir depuis une fiche ; `null` : elle le peut. */
export function useRaisonSortie(): string | null {
  const sortie = useSortieEnAttente();
  const enCours = useSorties((s) => s.enregistrementEnCours === 'sortie');
  if (enCours) return MESSAGE_ATTENDRE_ECRITURE;
  if (sortie === null) return null;
  return sortie.incertaine ? MESSAGE_BASE_A_RELIRE : MESSAGE_REFUS_EN_ATTENTE;
}
