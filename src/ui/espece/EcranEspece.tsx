// Écran Fiche espèce (D-13, DESIGN_PLAN 16.6, 16.8), à l'adresse #espece/l<ligne>. La modification
// s'ouvre à la place de la liste des attributs ; stock et lots restent visibles.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { construireFicheEspece, suivanteARenseigner } from '../../domaine/especes/ficheEspece';
import { useEtatBase } from '../../store/baseStore';
import { especeStore, useEspece } from '../../store/especeStore';
import { RAISON_BASE } from '../../store/messages';
import { useSynthese } from '../../store/synthese';
import { useUiStore } from '../../store/uiStore';
import { BaseIndisponible } from '../base/BaseIndisponible';
import { BoutonRelire } from '../reglages/BoutonRelire';
import { AttributsVue } from './AttributsVue';
import { LotsEspeceVue } from './LotsEspeceVue';
import { PanneauEspece } from './PanneauEspece';
import { StockEspeceVue } from './StockEspeceVue';
import '../stock/stock.css';
import '../tableau/tableau.css';
import './espece.css';

export function EcranEspece() {
  const etat = useEtatBase();
  const ligne = useUiStore((s) => s.ligneEspece);
  const aller = useUiStore((s) => s.aller);
  const ouvrirLot = useUiStore((s) => s.ouvrirLot);
  const filtrerStock = useUiStore((s) => s.filtrerStock);
  const ouvrirEspece = useUiStore((s) => s.ouvrirEspece);
  const edition = useEspece((s) => s.edition);
  const enCours = useEspece((s) => s.enregistrementEnCours);
  const resultat = useEspece((s) => s.dernierResultat);
  const synthese = useSynthese();
  const refModifier = useRef<HTMLButtonElement>(null);
  const refSucces = useRef<HTMLParagraphElement>(null);
  // Un résultat déjà là au montage ne déplace pas le focus.
  const resultatVu = useRef(resultat);
  const rendreFocus = useRef(false);
  const vue = etat.statut === 'pret' ? etat.vue : null;
  const attributs = etat.statut === 'pret' ? etat.base.classeurV2.attributsEspeces : null;
  const fiche = useMemo(
    () =>
      vue && attributs && ligne !== null ? construireFicheEspece(vue, attributs, ligne) : null,
    [vue, attributs, ligne],
  );

  // La ligne ne suffit pas à identifier l'espèce : la liste peut avoir été réordonnée dans Excel.
  const ouvert =
    edition !== null &&
    fiche !== null &&
    edition.ligne === fiche.attributs.ligne &&
    edition.origine.espece === fiche.attributs.espece &&
    edition.origine.code === fiche.attributs.code;
  // Le refus ou le succès porte sur la ligne affichée ; il ne s'écrit ici que panneau fermé.
  const ligneAffichee = fiche?.attributs.ligne ?? ligne;
  const ici = !ouvert && resultat?.ligne === ligneAffichee ? resultat : null;

  // La fiche s'ouvre en tête : le lien a pu être cliqué en bas d'un écran long. Avant les effets
  // du panneau, pour que le focus sur un champ garde le dernier mot sur le défilement.
  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0;
  }, [ligne]);

  // Jamais la saisie d'une espèce sous le nom d'une autre. Pendant un enregistrement, `fermer` ne
  // fait rien : l'effet repasse quand il se termine.
  useEffect(() => {
    if (vue !== null && edition !== null && !ouvert) especeStore.getState().fermer();
  }, [vue, edition, ouvert, enCours]);

  useEffect(() => {
    if (!ouvert && rendreFocus.current) {
      rendreFocus.current = false;
      refModifier.current?.focus();
    }
  }, [ouvert]);

  useEffect(() => {
    if (resultat === resultatVu.current) return;
    resultatVu.current = resultat;
    if (resultat?.type === 'succes') refSucces.current?.focus();
  }, [resultat]);

  if (etat.statut === 'erreur') return <BaseIndisponible etat={etat} libelle="Fiche espèce" />;

  if (etat.statut !== 'pret') {
    return (
      <div className="tableau-squelette" aria-busy="true">
        <div className="tableau-squelette-bloc" />
        <div className="tableau-squelette-bloc" />
      </div>
    );
  }

  const retour = (
    <button type="button" className="btn btn-discret" onClick={() => aller('tableau')}>
      <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
      Retour au tableau de bord
    </button>
  );

  const refus =
    ici?.type === 'refus' ? (
      <p role="alert" className="geste-erreur">
        <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>{ici.message}</span>
      </p>
    ) : null;

  if (fiche === null) {
    return (
      <article className="carte fiche-espece">
        {refus}
        <p>Cette espèce n&apos;apparaît pas dans la base affichée. Relisez la base.</p>
        <BoutonRelire />
        {retour}
      </article>
    );
  }

  const { espece, code } = fiche.attributs;
  const permission = especeStore.getState().permission();
  // Synthèse en échec : ne rien proposer, et ne rien affirmer.
  const suivante =
    ici?.type === 'succes' && synthese?.stock.ok
      ? suivanteARenseigner(synthese.stock.valeur, attributs ?? [], fiche.attributs.ligne)
      : undefined;

  const modifier = (): void => especeStore.getState().ouvrir(fiche.attributs.ligne);
  const passerALaSuivante = (vers: number): void => {
    // Dans cet ordre : l'écran trouve le panneau déjà ouvert sur la bonne ligne.
    especeStore.getState().ouvrir(vers);
    ouvrirEspece(vers);
  };
  return (
    <article className="fiche-espece">
      {retour}
      <div className="fiche-espece-tete">
        <h3>{espece}</h3>
        {code !== null && <span className="donnees fiche-espece-code">{code}</span>}
      </div>
      <div className="fiche-espece-grille">
        <div className="fiche-espece-colonne">
          {refus}
          {ici?.type === 'succes' ? (
            <div className="espece-enchainement">
              <p role="status" className="doux" ref={refSucces} tabIndex={-1}>
                {ici.message}
              </p>
              {typeof suivante === 'number' ? (
                <button
                  type="button"
                  className="btn-secondaire"
                  onClick={() => passerALaSuivante(suivante)}
                >
                  Espèce suivante à renseigner
                </button>
              ) : null}
              {suivante === null ? <p>Toutes les espèces en stock ont une fiche</p> : null}
            </div>
          ) : null}
          {ouvert ? (
            <PanneauEspece
              key={edition.ligne}
              onFerme={() => {
                rendreFocus.current = true;
              }}
            />
          ) : (
            <>
              <AttributsVue attributs={fiche.attributs} />
              <button
                type="button"
                ref={refModifier}
                className="btn"
                disabled={!permission.permis}
                aria-describedby={permission.permis ? undefined : 'espece-lecture-seule'}
                onClick={modifier}
              >
                Modifier les attributs
              </button>
              {!permission.permis ? (
                <p id="espece-lecture-seule" className="doux">
                  {permission.raison ?? RAISON_BASE}
                </p>
              ) : null}
            </>
          )}
        </div>
        <div className="fiche-espece-colonne">
          <StockEspeceVue stock={fiche.stock} seuil={fiche.seuil} />
          <LotsEspeceVue
            lots={fiche.lots}
            lotsTous={fiche.lotsTous}
            onOuvrirLot={ouvrirLot}
            onVoirStock={() => filtrerStock(fiche.stock.visuel.filtre)}
          />
        </div>
      </div>
    </article>
  );
}
