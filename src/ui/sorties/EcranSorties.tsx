import { useEffect } from 'react';
import { useEtatBase } from '../../store/baseStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { FormulaireSortie } from './FormulaireSortie';
import { HistoriqueSorties } from './HistoriqueSorties';
import './sorties.css';

export function EcranSorties() {
  const etat = useEtatBase();
  const ligneLot = useUiStore((s) => s.ligneLot);
  useEffect(() => {
    if (ligneLot !== null && etat.statut === 'pret') {
      sortiesStore.getState().preremplirLot(ligneLot);
    }
  }, [ligneLot, etat.statut]);

  if (etat.statut === 'chargement') {
    return <p className="doux">Ouverture de votre base…</p>;
  }
  return (
    <div className="sorties">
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
