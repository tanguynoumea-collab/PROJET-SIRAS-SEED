import { useEffect } from 'react';
import { TYPES_SAISIS } from '../../domaine/mouvements/controlerMouvement';
import type { TypeSaisi } from '../../domaine/mouvements/controlerMouvement';
import { useEtatBase } from '../../store/baseStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { BaseIndisponible } from '../base/BaseIndisponible';
import { FormulaireSortie } from './FormulaireSortie';
import { HistoriqueSorties } from './HistoriqueSorties';
import './sorties.css';

const estTypeSaisi = (t: string | null): t is TypeSaisi =>
  t !== null && (TYPES_SAISIS as readonly string[]).includes(t);

export function EcranSorties() {
  const etat = useEtatBase();
  const ligneLot = useUiStore((s) => s.ligneLot);
  const typeDemande = useUiStore((s) => s.typeMouvementDemande);
  const brutDemande = useUiStore((s) => s.brutDemande);
  useEffect(() => {
    if (ligneLot !== null && etat.statut === 'pret') {
      sortiesStore
        .getState()
        .preremplirLot(ligneLot, estTypeSaisi(typeDemande) ? typeDemande : undefined, brutDemande);
    }
  }, [ligneLot, typeDemande, brutDemande, etat.statut]);

  if (etat.statut === 'erreur') return <BaseIndisponible etat={etat} libelle="Sorties" />;
  if (etat.statut === 'chargement') {
    return <p className="doux">Ouverture de votre base…</p>;
  }
  return (
    <div className="sorties">
      <p className="doux">Sorties, semis, ventes, éliminations et ajustements du stock.</p>
      <FormulaireSortie />
      <HistoriqueSorties
        onNouvelleSortie={() => {
          sortiesStore.getState().reinitialiser();
          document.getElementById('sortie-lot')?.focus();
        }}
      />
    </div>
  );
}
