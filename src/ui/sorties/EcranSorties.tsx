import { useEffect } from 'react';
import { TYPES_SAISIS } from '../../domaine/mouvements/controlerMouvement';
import type { TypeSaisi } from '../../domaine/mouvements/controlerMouvement';
import { MESSAGE_FORMAT_ANCIEN } from '../../domaine/xlsx/erreurs';
import { useEtatBase } from '../../store/baseStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { FormulaireSortie } from './FormulaireSortie';
import { HistoriqueSorties } from './HistoriqueSorties';
import './sorties.css';

const estTypeSaisi = (t: string | null): t is TypeSaisi =>
  t !== null && (TYPES_SAISIS as readonly string[]).includes(t);

export function EcranSorties() {
  const etat = useEtatBase();
  const ligneLot = useUiStore((s) => s.ligneLot);
  const typeDemande = useUiStore((s) => s.typeMouvementDemande);
  useEffect(() => {
    if (ligneLot !== null && etat.statut === 'pret') {
      sortiesStore
        .getState()
        .preremplirLot(ligneLot, estTypeSaisi(typeDemande) ? typeDemande : undefined);
    }
  }, [ligneLot, typeDemande, etat.statut]);

  if (etat.statut === 'chargement') {
    return <p className="doux">Ouverture de votre base…</p>;
  }
  if (etat.statut === 'pret' && !etat.vue) {
    return <p className="sortie-etat">{MESSAGE_FORMAT_ANCIEN}</p>;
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
