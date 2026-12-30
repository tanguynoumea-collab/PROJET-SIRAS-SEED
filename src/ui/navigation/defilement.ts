// Hauteur de page entre les écrans (D-18, D-19, D-21) : le seul fichier qui l'écrit au changement
// d'écran. Une nouvelle page s'ouvre en tête ; Précédent et Suivant rendent la hauteur laissée.
// À l'intérieur d'un écran, deux autres endroits font défiler la page, par `scrollIntoView` :
// `versCarte` (`EcranTableau.tsx`) et la confirmation d'annulation (`BoutonAnnulerSortie.tsx`).
//
// L'abonnement au store est synchrone : il est appelé pendant le `set`, avant que React ait rendu
// le nouvel écran. C'est le seul moment où la hauteur lue est encore celle de l'écran quitté.
// Pas d'écouteur de défilement : quand un écran court remplace un long, le navigateur rogne la
// hauteur, et l'écouteur enregistrerait ce rognage à la place de la hauteur laissée.
import { useLayoutEffect, useRef, useState } from 'react';
import { baseStore } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import type { AdresseUi } from '../../store/uiStore';

/** Ce qui fait changer de page : l'adresse, et le compte des arrivées par un visuel. */
type Adresse = AdresseUi & { arrivee: number };

const CHAMPS = ['ecran', 'ligneLot', 'ligneEspece', 'ficheOuverte', 'arrivee'] as const;

/** Largeur à partir de laquelle un lot s'ouvre à côté de la liste (`stock.css`). */
const DEUX_COLONNES = '(min-width: 1100px)';

interface Changement {
  /** Hauteur de l'écran quitté. */
  hauteur: number;
  /** Marque lue sur l'entrée d'historique où l'on arrive. */
  marque: string | null;
  large: boolean;
}

interface Decision {
  /** `null` : ne pas toucher à la page. */
  cible: number | null;
  /** Marque à poser sur une nouvelle entrée. */
  aMarquer: string | null;
}

interface Reperes {
  /** Hauteur rangée pour l'entrée où l'on revient ; `undefined` sur une nouvelle entrée. */
  retour: number | undefined;
  large: boolean;
  derniereListe: { hauteur: number; arrivee: number } | null;
  dernierTableau: number | null;
}

/** La hauteur à rendre, dans l'ordre des règles ; `null` : ne toucher à rien. */
function choisirCible(avant: Adresse, apres: Adresse, reperes: Reperes): number | null {
  const { retour, large, derniereListe, dernierTableau } = reperes;
  const memeStock =
    avant.ecran === 'stock' && apres.ecran === 'stock' && avant.arrivee === apres.arrivee;
  // À deux colonnes, la liste ne bouge pas, même par Précédent.
  if (memeStock && large) return null;
  if (retour !== undefined) return retour;
  // « Retour à la liste ».
  if (memeStock && avant.ligneLot !== null && apres.ligneLot === null) {
    return derniereListe?.arrivee === apres.arrivee ? derniereListe.hauteur : 0;
  }
  // « Retour au tableau de bord ».
  if (avant.ecran === 'espece' && apres.ecran === 'tableau') return dernierTableau ?? 0;
  return 0;
}

/**
 * Mémoire des hauteurs, sans lecture ni écriture du navigateur. `jeton` distingue ses marques de
 * celles d'une autre session : `history.state` survit à un rechargement, pas cette mémoire.
 */
function creerSuivi(jeton: string) {
  let compte = 0;
  let courante = '';
  const hauteurs = new Map<string, number>();
  let derniereListe: { hauteur: number; arrivee: number } | null = null;
  let dernierTableau: number | null = null;

  const nouvelle = (): string => {
    compte += 1;
    courante = `${jeton}-${compte}`;
    return courante;
  };

  return {
    /** Au montage : la marque à poser sur l'entrée déjà ouverte, `null` si elle l'a déjà. */
    ouvrir(marque: string | null): string | null {
      if (marque?.startsWith(`${jeton}-`)) {
        courante = marque;
        return null;
      }
      return nouvelle();
    },

    changer(avant: Adresse, apres: Adresse, { hauteur, marque, large }: Changement): Decision {
      hauteurs.set(courante, hauteur);
      if (avant.ecran === 'stock' && avant.ligneLot === null) {
        derniereListe = { hauteur, arrivee: avant.arrivee };
      }
      if (avant.ecran === 'tableau') dernierTableau = hauteur;

      // Une marque connue, autre que celle qu'on quitte : Précédent ou Suivant.
      const retour = marque !== null && marque !== courante ? hauteurs.get(marque) : undefined;
      let aMarquer: string | null = null;
      if (marque !== null && retour !== undefined) courante = marque;
      else aMarquer = nouvelle();

      const cible = choisirCible(avant, apres, { retour, large, derniereListe, dernierTableau });
      return { cible, aMarquer };
    },
  };
}

// Dans l'iframe de claude.ai, l'historique peut être refusé ou absent (D-21) : chaque accès a son
// `try`. Sans marque, tout devient « nouvelle entrée », donc en tête.

/** `null` : `history.state` ne se lit pas, on n'y écrira pas. */
function lireHistorique(): { etat: object; marque: string | null } | null {
  try {
    const brut: unknown = history.state;
    const etat = typeof brut === 'object' && brut !== null ? brut : {};
    const marque = 'sirasEntree' in etat ? etat.sirasEntree : null;
    return { etat, marque: typeof marque === 'string' ? marque : null };
  } catch {
    return null;
  }
}

function marquer(id: string): void {
  const lu = lireHistorique();
  if (lu === null) return;
  try {
    history.replaceState({ ...lu.etat, sirasEntree: id }, '');
  } catch {
    // Entrée sans marque : elle s'ouvrira en tête.
  }
}

function reglerRestauration(mode: ScrollRestoration): void {
  try {
    history.scrollRestoration = mode;
  } catch {
    // Le navigateur garde la main : la hauteur écrite ensuite reste la dernière.
  }
}

function deuxColonnes(): boolean {
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia(DEUX_COLONNES).matches;
  } catch {
    return false;
  }
}

/** À appeler une seule fois, par le Shell. */
export function useDefilement(): void {
  const ecran = useUiStore((s) => s.ecran);
  const ligneLot = useUiStore((s) => s.ligneLot);
  const ligneEspece = useUiStore((s) => s.ligneEspece);
  const ficheOuverte = useUiStore((s) => s.ficheOuverte);
  const arrivee = useUiStore((s) => s.arrivee);
  const statut = baseStore((s) => s.etat.statut);
  const [suivi] = useState(() => creerSuivi(Math.random().toString(36).slice(2, 10)));
  /** Hauteur décidée et pas encore écrite. */
  const attente = useRef<number | null>(null);

  useLayoutEffect(() => {
    reglerRestauration('manual');
    const aPoser = suivi.ouvrir(lireHistorique()?.marque ?? null);
    if (aPoser !== null) marquer(aPoser);

    const desabonner = useUiStore.subscribe((apres, avant) => {
      // Tout autre changement est ignoré, dont le `hashchange` tardif qui repose l'adresse.
      if (CHAMPS.every((champ) => apres[champ] === avant[champ])) return;
      const { cible, aMarquer } = suivi.changer(avant, apres, {
        hauteur: attente.current ?? document.documentElement.scrollTop,
        marque: lireHistorique()?.marque ?? null,
        large: deuxColonnes(),
      });
      if (aMarquer !== null) marquer(aMarquer);
      attente.current = cible;
    });
    return () => {
      desabonner();
      attente.current = null;
      reglerRestauration('auto');
    };
  }, [suivi]);

  // Le contenu est dans la page, rien n'est encore peint, et les `useEffect` qui donnent le focus
  // passent après : le champ focalisé reste visible.
  useLayoutEffect(() => {
    const cible = attente.current;
    if (cible === null) return;
    // Base en chargement : une hauteur non nulle attend le contenu.
    if (statut === 'chargement' && cible !== 0) return;
    attente.current = null;
    document.documentElement.scrollTop = cible;
  }, [ecran, ligneLot, ligneEspece, ficheOuverte, arrivee, statut]);
}
