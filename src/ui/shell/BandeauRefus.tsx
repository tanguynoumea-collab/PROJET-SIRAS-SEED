// Un refus d'espèce, de geste ou de sortie qui n'est pas à l'écran (10.1 D-01, D-02), et le sort d'une
// modification d'espèce connu après relecture (10.1 D-08). Jamais en double avec la fiche.
import type { ReactNode } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { construireFicheEspece } from '../../domaine/especes/ficheEspece';
import type { AttributsEspece } from '../../domaine/modele/typesV2';
import { useRefusEnAttente, type RefusEnAttente } from '../../store/attente';
import { useEtatBase } from '../../store/baseStore';
import {
  especeStore,
  MESSAGE_A_VERIFIER,
  MESSAGE_NON_RETROUVEE,
  sortSurFiche,
  SUITE_NON_RETROUVEE,
  useEspece,
  type SortModification,
} from '../../store/especeStore';
import { gesteStore } from '../../store/gesteStore';
import { sortiesStore } from '../../store/sortiesStore';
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
  const acte = genre === 'geste' ? 'Le geste' : 'Le mouvement';
  const sansNom = genre === 'geste' ? `${acte} sur le lot` : 'Votre mouvement';
  const sujet = nom === null ? sansNom : `${acte} sur le lot ${nom}`;
  return `${sujet} ${incertaine ? "n'est peut-être pas enregistré" : "n'a pas été enregistré"}.`;
}

function Refus({ refus }: { refus: RefusEnAttente }) {
  const { genre, ligne, message, incertaine, ficheDisparue } = refus;
  const suite = message === MESSAGE_NON_RETROUVEE ? SUITE_NON_RETROUVEE : message;
  const revenir = (): void => {
    const { aller, ouvrirEspece, ouvrirLot } = useUiStore.getState();
    if (ligne === null) aller('sorties');
    else if (genre === 'espece') ouvrirEspece(ligne);
    else ouvrirLot(ligne);
  };
  const abandonner = (): void => {
    const stores = { espece: especeStore, geste: gesteStore, sortie: sortiesStore };
    stores[genre].getState().abandonner();
    focaliserTitreEcran();
  };
  return (
    <Bandeau ton={incertaine ? 'attention' : 'erreur'} texte={`${premierePhrase(refus)} ${suite}`}>
      {ficheDisparue ? null : (
        <button type="button" className="btn" onClick={revenir}>
          {genre === 'sortie' ? 'Revenir au mouvement' : 'Revenir à la fiche'}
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

const TONS: Record<SortModification['issue'], Ton> = {
  ecrite: 'info',
  non_ecrite: 'erreur',
  a_verifier: 'attention',
};

function texteSort({ issue, espece }: SortModification): string {
  const sujet = `La modification de ${espece}`;
  if (issue === 'ecrite') return `${sujet} était bien enregistrée.`;
  if (issue === 'non_ecrite') return `${sujet} n'a pas été enregistrée.`;
  return `${sujet} n'est peut-être pas enregistrée. ${MESSAGE_A_VERIFIER}`;
}

/** Plus aucune saisie n'attend : un message à lire, qui ne bloque rien. */
function Sort({ sort }: { sort: SortModification }) {
  const { issue, ligne, espece } = sort;
  const etat = useEtatBase();
  const enPlace =
    etat.statut === 'pret' &&
    etat.base.classeurV2.attributsEspeces.some((a) => a.ligne === ligne && a.espece === espece);
  const voir = (): void => {
    useUiStore.getState().ouvrirEspece(ligne);
    focaliserTitreEcran();
  };
  const compris = (): void => {
    especeStore.getState().oublierSort(espece);
    focaliserTitreEcran();
  };
  return (
    <Bandeau ton={TONS[issue]} texte={texteSort(sort)}>
      {issue === 'non_ecrite' && enPlace ? (
        <button type="button" className="btn btn-secondaire" onClick={voir}>
          Voir la fiche
        </button>
      ) : null}
      <button type="button" className="btn" onClick={compris}>
        Compris
      </button>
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
  const sorts = useEspece((s) => s.sorts);
  const especeAffichee = useEspeceAffichee();
  const basePrete = useEtatBase().statut === 'pret';
  // L'écran Sorties se sert aussi de `ligneLot`, sans montrer la fiche du lot.
  const surSorties = useUiStore((s) => s.ecran === 'sorties');
  const lotAffiche = useUiStore((s) => (s.ecran === 'stock' ? s.ligneLot : null));

  const surSaFiche = ({ genre, ligne, ficheDisparue }: RefusEnAttente): boolean => {
    if (!basePrete || ficheDisparue) return false;
    if (genre === 'sortie') return surSorties;
    return genre === 'espece' ? especeAffichee?.ligne === ligne : lotAffiche === ligne;
  };

  const surFiche = sortSurFiche(sorts, especeAffichee);
  const refus = enAttente.filter((r) => !surSaFiche(r));
  const aLire = sorts.filter((s) => !s.lu && s !== surFiche);
  if (refus.length === 0 && aLire.length === 0) return null;

  // Un seul bloc collant : visible même page défilée, et deux refus ne se recouvrent pas.
  return (
    <div className="bandeaux-refus">
      {refus.map((r) => (
        <Refus key={r.genre} refus={r} />
      ))}
      {aLire.map((s) => (
        <Sort key={s.espece} sort={s} />
      ))}
    </div>
  );
}
