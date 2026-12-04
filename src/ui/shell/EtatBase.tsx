import { AlertTriangle, Info, Loader2 } from 'lucide-react';
import { baseStore, useEtatBase } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';

const nombre = (n: number): string => new Intl.NumberFormat('fr-FR').format(n);

export function CompteurLots() {
  const etat = useEtatBase();
  if (etat.statut !== 'pret') return null;
  return <span className="compteur-lots">{nombre(etat.index.lignes.length)} lots</span>;
}

export function EtatBase() {
  const etat = useEtatBase();
  const aller = useUiStore((s) => s.aller);

  if (etat.statut === 'chargement') {
    return (
      <div className="bandeau-base" role="status">
        <Loader2 size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>Ouverture de votre base…</span>
      </div>
    );
  }

  if (etat.statut === 'erreur') {
    const reessayable = etat.code === 'injoignable' || etat.code === 'amorcage_en_cours';
    return (
      <div className="bandeau-base bandeau-base-erreur" role="alert">
        <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>{etat.message}</span>
        {reessayable ? (
          <button
            type="button"
            className="btn"
            onClick={() => void baseStore.getState().reessayer()}
          >
            Réessayer
          </button>
        ) : null}
        {etat.code === 'base_introuvable' ? (
          <button type="button" className="btn" onClick={() => aller('reglages')}>
            Réparer
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <>
      {etat.base.repli ? (
        <div className="bandeau-base bandeau-base-attention" role="status">
          <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Reprise de la version précédente de votre base.</span>
        </div>
      ) : null}
      {etat.bienvenue ? (
        <div className="bandeau-base" role="status">
          <Info size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Votre base est prête : {nombre(etat.index.lignes.length)} lots</span>
          <button
            type="button"
            className="btn"
            onClick={() => void baseStore.getState().masquerBienvenue()}
          >
            Compris
          </button>
        </div>
      ) : null}
    </>
  );
}
