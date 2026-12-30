// Écran Fiche espèce (D-13, DESIGN_PLAN 16.6, 16.8), à l'adresse #espece/l<ligne>.
import { useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import { construireFicheEspece } from '../../domaine/especes/ficheEspece';
import { useEtatBase } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { BaseIndisponible } from '../base/BaseIndisponible';
import { BoutonRelire } from '../reglages/BoutonRelire';
import { AttributsVue } from './AttributsVue';
import { LotsEspeceVue } from './LotsEspeceVue';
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
  const vue = etat.statut === 'pret' ? etat.vue : null;
  const attributs = etat.statut === 'pret' ? etat.base.classeurV2.attributsEspeces : null;
  const fiche = useMemo(
    () =>
      vue && attributs && ligne !== null ? construireFicheEspece(vue, attributs, ligne) : null,
    [vue, attributs, ligne],
  );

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

  if (fiche === null) {
    return (
      <article className="carte fiche-espece">
        <p>Cette espèce n&apos;apparaît pas dans la base affichée. Relisez la base.</p>
        <BoutonRelire />
        {retour}
      </article>
    );
  }

  const { espece, code } = fiche.attributs;
  return (
    <article className="fiche-espece">
      {retour}
      <div className="fiche-espece-tete">
        <h3>{espece}</h3>
        {code !== null && <span className="donnees fiche-espece-code">{code}</span>}
      </div>
      <div className="fiche-espece-grille">
        <AttributsVue attributs={fiche.attributs} />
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
