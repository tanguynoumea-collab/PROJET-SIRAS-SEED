import { useDeferredValue, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { rechercher } from '../../domaine/recherche/rechercher';
import { baseStore, useEtatBase } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { ListeLots } from './ListeLots';
import { FicheLotVue } from './FicheLotVue';
import './stock.css';

const PAGE = 100;

export function EcranStock() {
  const etat = useEtatBase();
  const ligneLot = useUiStore((s) => s.ligneLot);
  const ouvrirLot = useUiStore((s) => s.ouvrirLot);
  const [requete, setRequete] = useState('');
  const [limite, setLimite] = useState(PAGE);
  const differee = useDeferredValue(requete);

  const index = etat.statut === 'pret' ? etat.index : null;
  const resultats = useMemo(() => (index ? rechercher(index, differee) : []), [index, differee]);

  // 04.5 D-09 : une base en erreur dit pourquoi et propose une action, jamais un squelette sans fin.
  if (etat.statut === 'erreur') {
    return (
      <section className="carte" role="alert" aria-label="Stock">
        <p>Votre base n'a pas pu être ouverte : {etat.message}</p>
        <button type="button" className="btn" onClick={() => void baseStore.getState().reessayer()}>
          Réessayer
        </button>
      </section>
    );
  }

  if (etat.statut === 'chargement') {
    return (
      <div className="stock-squelette" aria-busy="true">
        <div className="squelette-ligne" />
        <div className="squelette-ligne" />
        <div className="squelette-ligne" />
      </div>
    );
  }

  const nombre = resultats.length;
  const visibles = resultats.slice(0, limite);
  const filtre = requete.trim() !== '';
  const changer = (v: string) => {
    setRequete(v);
    setLimite(PAGE);
  };

  return (
    <div className={ligneLot != null ? 'stock-disposition stock-avec-fiche' : 'stock-disposition'}>
      {ligneLot != null ? (
        <div className="stock-fiche">
          <FicheLotVue ligne={ligneLot} />
        </div>
      ) : null}
      <section className="stock-recherche" aria-label="Recherche dans le stock">
        <label className="champ-recherche">
          <Search size={18} strokeWidth={1.75} aria-hidden="true" />
          <input
            type="search"
            role="searchbox"
            aria-label="Rechercher un lot"
            placeholder="Lot, espèce, site, client, année…"
            value={requete}
            onChange={(e) => changer(e.target.value)}
          />
        </label>
        <p className="doux compteur-resultats" role="status" aria-live="polite">
          {nombre} {nombre > 1 ? 'lots' : 'lot'}
        </p>
        {nombre === 0 ? (
          <div className="stock-vide">
            <p>{filtre ? `Aucun lot pour "${requete.trim()}"` : 'Aucun lot dans la base.'}</p>
            {filtre ? (
              <button type="button" className="btn" onClick={() => changer('')}>
                Effacer les filtres
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <ListeLots lots={visibles} onOuvrir={ouvrirLot} />
            {nombre > limite ? (
              <button
                type="button"
                className="btn btn-discret"
                onClick={() => setLimite(limite + PAGE)}
              >
                Afficher 100 de plus
              </button>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
