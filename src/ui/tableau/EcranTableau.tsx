// Écran Tableau de bord : le bandeau, puis une carte par question (DESIGN_PLAN 16.5, 16.8).
import type { ReactNode } from 'react';
import type { Carte, Synthese } from '../../domaine/stock/syntheseTypes';
import { useRaisonVerrou } from '../../store/attente';
import { useEtatBase } from '../../store/baseStore';
import { especeStore } from '../../store/especeStore';
import { useSynthese } from '../../store/synthese';
import { useUiStore } from '../../store/uiStore';
import { BaseIndisponible } from '../base/BaseIndisponible';
import { FrontiereErreur } from '../shell/FrontiereErreur';
import { ACompleterCarte } from './ACompleterCarte';
import { BandeauAlertes } from './BandeauAlertes';
import { CeQuiVieillitCarte } from './CeQuiVieillitCarte';
import { ID_CARTE_SEUIL, ID_CARTE_VIEILLIT } from './identifiants';
import { SousLeSeuilCarte } from './SousLeSeuilCarte';
import { StockParEspeceCarte } from './StockParEspeceCarte';
import './tableau.css';

/** À la place d'une carte qui n'a pas pu être calculée ou affichée (D-15). */
function CarteEchec({ titre, id }: { titre: string; id?: string }) {
  return (
    <section className="carte tableau-carte">
      <h3 id={id} tabIndex={-1}>
        {titre}
      </h3>
      <p>Cette carte n&apos;a pas pu être calculée. Les autres restent justes.</p>
    </section>
  );
}

interface EmplacementProps<T> {
  titre: string;
  id?: string;
  carte: Carte<T>;
  reprise: Synthese;
  rendu: (valeur: T) => ReactNode;
}

function Emplacement<T>({ titre, id, carte, reprise, rendu }: EmplacementProps<T>) {
  const echec = <CarteEchec titre={titre} id={id} />;
  if (!carte.ok) return echec;
  return (
    <FrontiereErreur repli={echec} reprise={reprise}>
      {rendu(carte.valeur)}
    </FrontiereErreur>
  );
}

/** Du bandeau à une carte : défilement et focus, l'adresse de la page ne change pas. */
function versCarte(id: string): void {
  const titre = document.getElementById(id);
  titre?.scrollIntoView?.({ block: 'start' });
  titre?.focus({ preventScroll: true });
}

function Cartes({ synthese }: { synthese: Synthese }) {
  const filtrerStock = useUiStore((s) => s.filtrerStock);
  const ouvrirLot = useUiStore((s) => s.ouvrirLot);
  const ouvrirEspece = useUiStore((s) => s.ouvrirEspece);
  const raisonRenseigner = useRaisonVerrou();
  // Dans cet ordre : la fiche trouve la modification déjà ouverte. En lecture seule, `ouvrir` ne
  // fait rien et la fiche dit pourquoi.
  const renseigner = (ligne: number): void => {
    especeStore.getState().ouvrir(ligne);
    ouvrirEspece(ligne);
  };
  return (
    <div className="tableau">
      <FrontiereErreur repli={<CarteEchec titre="Alertes" />} reprise={synthese}>
        <BandeauAlertes
          synthese={synthese}
          versCarte={versCarte}
          onRenseigner={renseigner}
          raisonRenseigner={raisonRenseigner}
        />
      </FrontiereErreur>
      <div className="tableau-grille">
        <Emplacement
          reprise={synthese}
          titre="Stock par espèce"
          carte={synthese.stock}
          rendu={(v) => (
            <StockParEspeceCarte
              stock={v}
              onOuvrirStock={filtrerStock}
              onOuvrirEspece={ouvrirEspece}
            />
          )}
        />
        <div className="tableau-colonne">
          <Emplacement
            reprise={synthese}
            titre="Sous le seuil"
            id={ID_CARTE_SEUIL}
            carte={synthese.sousSeuil}
            rendu={(v) => <SousLeSeuilCarte valeur={v} onOuvrirEspece={ouvrirEspece} />}
          />
          <Emplacement
            reprise={synthese}
            titre="Ce qui vieillit"
            id={ID_CARTE_VIEILLIT}
            carte={synthese.vieillissement}
            rendu={(v) => (
              <CeQuiVieillitCarte
                valeur={v}
                onOuvrirStock={filtrerStock}
                onOuvrirLot={ouvrirLot}
                onOuvrirEspece={ouvrirEspece}
              />
            )}
          />
          <Emplacement
            reprise={synthese}
            titre="À compléter"
            carte={synthese.aCompleter}
            rendu={(v) => <ACompleterCarte valeur={v} onOuvrirStock={filtrerStock} />}
          />
        </div>
      </div>
    </div>
  );
}

export function EcranTableau() {
  const etat = useEtatBase();
  const synthese = useSynthese();

  if (etat.statut === 'erreur') return <BaseIndisponible etat={etat} libelle="Tableau de bord" />;

  if (synthese === null) {
    return (
      <div className="tableau-squelette" aria-busy="true">
        <div className="tableau-squelette-bloc" />
        <div className="tableau-squelette-bloc" />
        <div className="tableau-squelette-bloc" />
        <div className="tableau-squelette-bloc" />
      </div>
    );
  }

  return <Cartes synthese={synthese} />;
}
