// Un refus d'espèce ou de geste dont la fiche n'est pas à l'écran (10.1 D-01, D-02), et le sort d'une
// modification d'espèce connu après relecture (10.1 D-08). Jamais en double avec la fiche.
import type { ReactNode } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { construireFicheEspece } from '../../domaine/especes/ficheEspece';
import type { AttributsEspece } from '../../domaine/modele/typesV2';
import { useRefusEnAttente, type RefusEnAttente } from '../../store/attente';
import { useEtatBase } from '../../store/baseStore';
import {
  especeStore,
  MESSAGE_NON_RETROUVEE,
  SUITE_NON_RETROUVEE,
  useEspece,
} from '../../store/especeStore';
import { gesteStore } from '../../store/gesteStore';
import { useUiStore } from '../../store/uiStore';
import { focaliserTitreEcran } from './titreEcran';

type Ton = 'info' | 'attention' | 'erreur';

const CLASSES: Record<Ton, string> = {
  info: 'bandeau-base bandeau-base-repli',
  attention: 'bandeau-base bandeau-base-attention bandeau-base-repli',
  erreur: 'bandeau-base bandeau-base-erreur bandeau-base-repli',
};

function Bandeau({ ton, texte, children }: { ton: Ton; texte: string; children: ReactNode }) {
  const Icone = ton === 'info' ? Info : AlertTriangle;
  return (
    <div className={CLASSES[ton]} role={ton === 'info' ? 'status' : 'alert'}>
      <Icone size={18} strokeWidth={1.75} aria-hidden="true" />
      {/* Le texte prend la ligne de l'icône ; les boutons passent dessous, à toute largeur. */}
      <span className="bandeau-base-texte" style={{ flex: '1 1 calc(100% - 40px)' }}>
        {texte}
      </span>
      <div className="bandeau-base-actions" style={{ flexWrap: 'wrap' }}>
        {children}
      </div>
    </div>
  );
}

function premierePhrase({ genre, nom, incertaine }: RefusEnAttente): string {
  if (genre === 'espece') {
    const sujet = nom === null ? "La modification de l'espèce" : `La modification de ${nom}`;
    return `${sujet} ${incertaine ? "n'est peut-être pas enregistrée" : "n'a pas été enregistrée"}.`;
  }
  const sujet = nom === null ? 'Le geste sur le lot' : `Le geste sur le lot ${nom}`;
  return `${sujet} ${incertaine ? "n'est peut-être pas enregistré" : "n'a pas été enregistré"}.`;
}

function Refus({ refus }: { refus: RefusEnAttente }) {
  const { genre, ligne, message, incertaine, ficheDisparue } = refus;
  const suite = message === MESSAGE_NON_RETROUVEE ? SUITE_NON_RETROUVEE : message;
  const revenir = (): void => {
    const { ouvrirEspece, ouvrirLot } = useUiStore.getState();
    if (genre === 'espece') ouvrirEspece(ligne);
    else ouvrirLot(ligne);
  };
  const abandonner = (): void => {
    if (genre === 'espece') especeStore.getState().abandonner();
    else gesteStore.getState().abandonner();
    focaliserTitreEcran();
  };
  return (
    <Bandeau ton={incertaine ? 'attention' : 'erreur'} texte={`${premierePhrase(refus)} ${suite}`}>
      {ficheDisparue ? null : (
        <button type="button" className="btn" onClick={revenir}>
          Revenir à la fiche
        </button>
      )}
      {incertaine ? null : (
        <button type="button" className="btn btn-secondaire" onClick={abandonner}>
          Abandonner la saisie
        </button>
      )}
    </Bandeau>
  );
}

/** L'espèce que montre la fiche à l'écran ; un nom répété renvoie à sa première ligne. */
function useEspeceAffichee(): AttributsEspece | null {
  const etat = useEtatBase();
  const ecran = useUiStore((s) => s.ecran);
  const ligne = useUiStore((s) => s.ligneEspece);
  if (etat.statut !== 'pret' || ecran !== 'espece' || ligne === null) return null;
  const fiche = construireFicheEspece(etat.vue, etat.base.classeurV2.attributsEspeces, ligne);
  return fiche?.attributs ?? null;
}

export function BandeauRefus() {
  const enAttente = useRefusEnAttente();
  const resultat = useEspece((s) => s.dernierResultat);
  const especeAffichee = useEspeceAffichee();
  const basePrete = useEtatBase().statut === 'pret';
  // L'écran Sorties se sert aussi de `ligneLot`, sans montrer la fiche du lot.
  const lotAffiche = useUiStore((s) => (s.ecran === 'stock' ? s.ligneLot : null));

  const surSaFiche = ({ genre, ligne, ficheDisparue }: RefusEnAttente): boolean => {
    if (!basePrete || ficheDisparue) return false;
    return genre === 'espece' ? especeAffichee?.ligne === ligne : lotAffiche === ligne;
  };

  const espece = resultat?.espece;
  const sortAilleurs =
    resultat !== null &&
    espece !== undefined &&
    !(especeAffichee?.ligne === resultat.ligne && especeAffichee.espece === espece);
  const compris = (): void => {
    especeStore.setState({ dernierResultat: null });
    focaliserTitreEcran();
  };

  return (
    <>
      {enAttente
        .filter((r) => !surSaFiche(r))
        .map((r) => (
          <Refus key={r.genre} refus={r} />
        ))}
      {sortAilleurs ? (
        <Bandeau
          ton={resultat.type === 'succes' ? 'info' : 'attention'}
          texte={
            resultat.type === 'succes'
              ? `La modification de ${espece} était bien enregistrée.`
              : `La modification de ${espece} n'est peut-être pas enregistrée. ${resultat.message}`
          }
        >
          <button type="button" className="btn" onClick={compris}>
            Compris
          </button>
        </Bandeau>
      ) : null}
    </>
  );
}
