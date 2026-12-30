// Panneau de geste de la fiche du lot (§15.5, §15.7) : un titre, deux à quatre champs, « Annuler »
// et un bouton qui dit ce qu'il fait. Aucun affichage optimiste : le store n'écrit qu'après relecture.
// Vrai formulaire : Entrée enregistre, mais ne confirme jamais l'annulation d'une clôture.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, MouseEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ProblemeGeste } from '../../domaine/gestes/types';
import { useEtatBase } from '../../store/baseStore';
import { gesteEnAttente, gesteStore, useGeste } from '../../store/gesteStore';
import type { TypeGesteOuvert } from '../../store/gesteStore';
import { RAISON_BASE } from '../../store/messages';
import { suiteDeDoubleClic } from '../doubleClic';
import { focaliserMessage } from '../focusMessage';
import { BoutonRelire } from '../reglages/BoutonRelire';
import { GesteAnnulerCloture } from './GesteAnnulerCloture';
import { GesteCloture } from './GesteCloture';
import { GesteTest } from './GesteTest';
import { GesteTri } from './GesteTri';
import { MessagesChamp } from './champsGeste';
import type { PropsCorpsGeste } from './champsGeste';

export const TITRES_GESTE: Record<TypeGesteOuvert, string> = {
  tri: 'Enregistrer le tri',
  masse_triee: 'Enregistrer la masse triée',
  cloture: 'Clôturer le lot',
  annulation_cloture: 'Annuler la clôture',
  test: 'Saisir un test',
};

/** Lu dans le store et non dans le rendu : un second appui peut précéder le rendu suivant. */
function envoiPossible(): boolean {
  const s = gesteStore.getState();
  return !s.enregistrementEnCours && !s.bloqueJusquaRelecture && s.permission().permis;
}

/** Texte du bouton d'action : il dit exactement ce qu'il fait. */
function texteAction(type: TypeGesteOuvert, fusion: boolean): string {
  if (type === 'annulation_cloture') return 'Annuler la clôture…';
  if (type === 'test') return 'Enregistrer le test';
  if (type === 'cloture') return fusion ? 'Clôturer et fusionner' : 'Clôturer le lot';
  return TITRES_GESTE[type];
}

interface Props {
  ligne: number;
  onFerme: () => void;
}

export function PanneauGeste({ ligne, onFerme }: Props) {
  const etat = useEtatBase();
  const geste = useGeste((s) => s.geste);
  const formulaire = useGeste((s) => s.formulaire);
  const enCours = useGeste((s) => s.enregistrementEnCours);
  const bloque = useGeste((s) => s.bloqueJusquaRelecture);
  const messageIncertain = useGeste((s) => s.messageIncertain);
  const resultat = useGeste((s) => s.dernierResultat);
  const confirmation = useGeste((s) => s.formulaire.confirmation);
  const [tente, setTente] = useState(false);
  // Un autre geste ou un autre lot repart de zéro (réglage d'état pendant le rendu).
  const [cle, setCle] = useState<string | null>(null);
  const panneau = useRef<HTMLFormElement>(null);
  const boutonRevenir = useRef<HTMLButtonElement>(null);
  const boutonAction = useRef<HTMLButtonElement>(null);
  const retourDemande = useRef(false);

  const visible = geste !== null && geste.ligne === ligne;
  const type = visible ? geste.type : null;
  const cleCourante = type === null ? null : `${type}-${ligne}`;
  if (cle !== cleCourante) {
    setCle(cleCourante);
    setTente(false);
  }

  const controle = useMemo(
    () => (visible ? gesteStore.getState().controler() : null),
    // Le contrôle dépend du formulaire et de la base affichée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, formulaire, etat, type],
  );

  // Focus sur le premier champ à l'ouverture (et quand on change de geste). Un refus déjà là le prend
  // à sa place : voir le dernier effet.
  useEffect(() => {
    if (type === null || gesteEnAttente(gesteStore.getState())) return;
    panneau.current
      ?.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled])')
      ?.focus();
  }, [type, ligne]);

  // La confirmation prend le focus sur « Revenir » ; seul un clic sur ce bouton le rend à l'action
  // (modifier la date annule aussi la confirmation, sans déplacer le focus).
  useEffect(() => {
    if (confirmation) boutonRevenir.current?.focus();
    else if (retourDemande.current) {
      retourDemande.current = false;
      boutonAction.current?.focus();
    }
  }, [confirmation]);

  // Un refus prend le focus, à son arrivée comme au retour sur la fiche, sauf si l'utilisatrice écrit
  // ailleurs (10.1 D-06). Dernier effet : au retour, il passe après la confirmation.
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (resultat?.type === 'refus' && resultat.ligne === ligne) focaliserMessage(message.current);
  }, [resultat, ligne]);

  if (!visible || type === null) return null;

  const permission = gesteStore.getState().permission();
  const desactive = !permission.permis || etat.statut !== 'pret' || enCours;

  // Une erreur de champ s'affiche après une tentative, ou dès que le champ est rempli.
  const touche = (p: ProblemeGeste): boolean => {
    if (p.gravite !== 'erreur' || tente) return true;
    switch (p.champ) {
      case 'masse':
        return formulaire.masseTexte !== '';
      case 'cloture':
        return formulaire.cloture !== '';
      case 'destination':
        return formulaire.destination.trim() !== '';
      case 'valeur':
        return formulaire.valeurTexte !== '';
      case 'date':
      case 'lot':
        return true;
      default:
        return false;
    }
  };
  const tous = controle?.problemes ?? [];
  const problemes = tous.filter(touche);
  const problemesLot = problemes.filter(
    (p) =>
      p.champ === 'lot' && !(type === 'annulation_cloture' && p.code === 'mouvements_conserves'),
  );

  const corps: PropsCorpsGeste = {
    formulaire,
    modifier: gesteStore.getState().modifier,
    desactive,
    problemes,
  };

  const fermer = (): void => {
    if (enCours) return;
    gesteStore.getState().fermer();
    onFerme();
  };

  const surTouche = (e: KeyboardEvent<HTMLFormElement>): void => {
    // Une Entrée maintenue ne doit pas traverser les étapes.
    if (e.key === 'Enter' && e.repeat) e.preventDefault();
    if (e.key === 'Escape') {
      e.stopPropagation();
      fermer();
    }
  };

  // L'écriture désactive tout le panneau, mais tous les navigateurs ne retirent pas le focus d'un champ
  // désactivé : après un envoi par Entrée, il le garderait au retour du refus. Retiré avant l'envoi,
  // car un élément désactivé peut refuser `blur`.
  const envoyer = (): void => {
    const actif = document.activeElement;
    if (actif instanceof HTMLElement && panneau.current?.contains(actif)) actif.blur();
    void gesteStore.getState().valider();
  };

  const agir = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    // À la confirmation, Entrée envoie encore un formulaire à un seul champ : rien ne part.
    if (!envoiPossible() || gesteStore.getState().formulaire.confirmation) return;
    setTente(true);
    if (controle?.pret !== true) return;
    if (type === 'annulation_cloture') {
      gesteStore.getState().modifier({ confirmation: true });
      return;
    }
    envoyer();
  };

  const revenir = (): void => {
    retourDemande.current = true;
    gesteStore.getState().modifier({ confirmation: false });
  };

  const confirmerAnnulation = (e: MouseEvent): void => {
    if (suiteDeDoubleClic(e) || !envoiPossible()) return;
    envoyer();
  };

  const refusIci = resultat?.type === 'refus' && resultat.ligne === ligne && !bloque;
  const raison = !permission.permis
    ? (permission.raison ?? RAISON_BASE)
    : etat.statut !== 'pret'
      ? RAISON_BASE
      : null;
  const enConfirmation = type === 'annulation_cloture' && confirmation;
  const fusion = type === 'cloture' && formulaire.cloture === 'Fusionné';

  return (
    <form
      ref={panneau}
      className="fiche-bloc panneau-geste"
      aria-labelledby="panneau-geste-titre"
      aria-busy={enCours}
      noValidate
      onSubmit={agir}
      onKeyDown={surTouche}
    >
      <h3 id="panneau-geste-titre">{TITRES_GESTE[type]}</h3>
      {problemesLot.length > 0 ? (
        <div role="alert" className="geste-bloc-lot">
          <MessagesChamp liste={problemesLot} champ="lot" />
        </div>
      ) : null}
      {bloque ? (
        <div className="geste-bandeau">
          <p ref={message} tabIndex={-1} role="alert" className="geste-erreur">
            <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{messageIncertain}</span>
          </p>
          <BoutonRelire relire={() => gesteStore.getState().relireBase()} />
        </div>
      ) : null}
      {refusIci ? (
        <p ref={message} tabIndex={-1} role="alert" className="geste-erreur">
          <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{resultat.message}</span>
        </p>
      ) : null}
      <div className="geste-champs">
        {type === 'tri' || type === 'masse_triee' ? <GesteTri {...corps} /> : null}
        {type === 'cloture' ? (
          <GesteCloture {...corps} famille={controle?.lot?.famille ?? null} />
        ) : null}
        {type === 'test' ? <GesteTest {...corps} /> : null}
        {type === 'annulation_cloture' ? (
          <GesteAnnulerCloture {...corps} confirmer={confirmation} />
        ) : null}
      </div>
      {controle?.recapitulatif ? (
        <p className="doux geste-recap">{controle.recapitulatif}</p>
      ) : null}
      <div className="panneau-geste-pied">
        {enConfirmation ? (
          <>
            <button
              key="revenir"
              ref={boutonRevenir}
              type="button"
              className="btn btn-secondaire"
              disabled={enCours}
              onClick={revenir}
            >
              Revenir
            </button>
            <button
              key="confirmer"
              type="button"
              className="btn"
              disabled={desactive || bloque}
              aria-busy={enCours}
              onClick={confirmerAnnulation}
            >
              {enCours ? 'Enregistrement…' : "Confirmer l'annulation"}
            </button>
          </>
        ) : (
          <>
            <button
              key="fermer"
              type="button"
              className="btn btn-secondaire"
              disabled={enCours}
              onClick={(e) => {
                // Deux clics sur le « Revenir » de la confirmation ne ferment pas le panneau.
                if (!suiteDeDoubleClic(e)) fermer();
              }}
            >
              {type === 'annulation_cloture' ? 'Revenir' : 'Annuler'}
            </button>
            <button
              key="agir"
              ref={boutonAction}
              type="submit"
              className="btn"
              disabled={desactive || bloque}
              aria-busy={enCours}
              aria-describedby={raison !== null ? 'geste-raison' : undefined}
            >
              {enCours ? 'Enregistrement…' : texteAction(type, fusion)}
            </button>
          </>
        )}
      </div>
      {raison !== null ? (
        <p id="geste-raison" className="doux">
          {raison}
        </p>
      ) : null}
      {bloque && raison === null ? (
        <p id="geste-raison" className="doux">
          Relisez la base avant de continuer.
        </p>
      ) : null}
    </form>
  );
}
