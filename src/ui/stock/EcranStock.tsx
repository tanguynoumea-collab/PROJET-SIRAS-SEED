import { useDeferredValue, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { rechercherLots } from '../../domaine/recherche/rechercherLots';
import { STATUTS_FILTRE } from '../../domaine/stock/vueLots';
import { MESSAGE_FORMAT_ANCIEN } from '../../domaine/xlsx/erreurs';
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
  const filtreStatut = useUiStore((s) => s.filtreStatut);
  const filtrerStock = useUiStore((s) => s.filtrerStock);
  const [requete, setRequete] = useState('');
  const [limite, setLimite] = useState(PAGE);
  const differee = useDeferredValue(requete);

  const vue = etat.statut === 'pret' ? etat.vue : null;
  const resultats = useMemo(
    () => (vue ? rechercherLots(vue, differee, filtreStatut) : []),
    [vue, differee, filtreStatut],
  );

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

  // Base encore au format 1 pendant la transition (D-09) : le refus définitif vient au dépôt.
  if (!vue) {
    return (
      <section className="carte" role="alert" aria-label="Stock">
        <p>{MESSAGE_FORMAT_ANCIEN}</p>
      </section>
    );
  }

  const nombre = resultats.length;
  const total = vue.lots.length;
  const visibles = resultats.slice(0, limite);
  const filtre = requete.trim() !== '';
  const changerStatut = (valeur: string) => {
    filtrerStock(valeur === '' ? null : valeur);
    setLimite(PAGE);
  };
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
        <select
          className="puce-statut"
          aria-label="Filtrer par statut"
          value={filtreStatut ?? ''}
          onChange={(e) => changerStatut(e.target.value)}
        >
          <option value="">Statut : tous</option>
          {STATUTS_FILTRE.map((st) => (
            <option key={st} value={st}>
              {`Statut : ${st}`}
            </option>
          ))}
        </select>
        <p className="doux compteur-resultats" role="status" aria-live="polite">
          {filtreStatut !== null
            ? `${nombre} ${nombre > 1 ? 'lots' : 'lot'} sur ${total}`
            : `${nombre} ${nombre > 1 ? 'lots' : 'lot'}`}
        </p>
        {nombre === 0 ? (
          <div className="stock-vide">
            <p>
              {filtre
                ? `Aucun lot pour "${requete.trim()}"`
                : filtreStatut !== null
                  ? `Aucun lot ${filtreStatut}`
                  : 'Aucun lot dans la base.'}
            </p>
            {filtre ? (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  changer('');
                  changerStatut('');
                }}
              >
                Effacer les filtres
              </button>
            ) : filtreStatut !== null ? (
              <button type="button" className="btn" onClick={() => changerStatut('')}>
                Effacer le filtre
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
