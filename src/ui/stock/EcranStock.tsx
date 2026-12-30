import { useDeferredValue, useMemo, useRef } from 'react';
import { Search } from 'lucide-react';
import { rechercherLots } from '../../domaine/recherche/rechercherLots';
import {
  creerContexteStock,
  FILTRE_VIDE,
  filtrerLots,
  nombreDeConditions,
  type FiltreStock,
} from '../../domaine/stock/filtreStock';
import { STATUTS_FILTRE } from '../../domaine/stock/vueLots';
import { useEtatBase } from '../../store/baseStore';
import { useJourLocal } from '../../store/jourLocal';
import { useUiStore } from '../../store/uiStore';
import { BaseIndisponible } from '../base/BaseIndisponible';
import { formaterNombre, pluriel } from '../formats';
import { useEtatGarde } from '../navigation/memoireEcrans';
import { ListeLots } from './ListeLots';
import { FicheLotVue } from './FicheLotVue';
import { PucesFiltre } from './PucesFiltre';
import './stock.css';

const PAGE = 100;

interface VideProps {
  /** Texte cherché, déjà rogné. */
  requete: string;
  filtre: FiltreStock;
  /** Vide la recherche et le filtre. */
  onToutEffacer: () => void;
  onEffacerFiltre: () => void;
}

/** Aucun lot à montrer : la raison, et de quoi en sortir. */
function StockVide({ requete, filtre, onToutEffacer, onEffacerFiltre }: VideProps) {
  const conditions = nombreDeConditions(filtre);
  const statutSeul = conditions === 1 && filtre.statut !== undefined;
  let raison = 'Aucun lot dans la base.';
  if (requete !== '') raison = `Aucun lot pour "${requete}"`;
  else if (statutSeul) raison = `Aucun lot ${filtre.statut}`;
  else if (conditions > 0) raison = 'Aucun lot ne correspond à ces filtres';

  return (
    <div className="stock-vide">
      <p>{raison}</p>
      {requete !== '' ? (
        <button type="button" className="btn" onClick={onToutEffacer}>
          Effacer les filtres
        </button>
      ) : conditions > 0 ? (
        <button type="button" className="btn" onClick={onEffacerFiltre}>
          {statutSeul ? 'Effacer le filtre' : 'Effacer les filtres'}
        </button>
      ) : null}
    </div>
  );
}

export function EcranStock() {
  const etat = useEtatBase();
  const ligneLot = useUiStore((s) => s.ligneLot);
  const ouvrirLot = useUiStore((s) => s.ouvrirLot);
  const filtre = useUiStore((s) => s.filtre);
  const arrivee = useUiStore((s) => s.arrivee);
  const changerFiltre = useUiStore((s) => s.changerFiltre);
  // Arriver par un visuel repart d'un écran neuf (D-18) : ce qui était gardé date d'avant.
  const neuf = { arrivee, requete: '', limite: PAGE };
  const [garde, garder] = useEtatGarde('stock', neuf);
  const courant = garde.arrivee === arrivee ? garde : neuf;
  const { requete, limite } = courant;
  const differee = useDeferredValue(requete);
  const jour = useJourLocal();
  const choixStatut = useRef<HTMLSelectElement>(null);
  const champRecherche = useRef<HTMLInputElement>(null);

  const vue = etat.statut === 'pret' ? etat.vue : null;
  const attributs = etat.statut === 'pret' ? etat.base.classeurV2.attributsEspeces : null;
  const contexte = useMemo(() => creerContexteStock(attributs ?? [], jour), [attributs, jour]);
  const filtres = useMemo(
    () => (vue ? filtrerLots(vue.lots, filtre, contexte) : []),
    [vue, filtre, contexte],
  );
  const resultats = useMemo(() => rechercherLots(filtres, differee), [filtres, differee]);

  // 04.5 D-09 : une base en erreur dit pourquoi et propose une action, jamais un squelette sans fin.
  if (etat.statut === 'erreur') return <BaseIndisponible etat={etat} libelle="Stock" />;

  if (etat.statut === 'chargement') {
    return (
      <div className="stock-squelette" aria-busy="true">
        <div className="squelette-ligne" />
        <div className="squelette-ligne" />
        <div className="squelette-ligne" />
      </div>
    );
  }

  if (!vue) return null; // seul l'état prêt reste ici : ne sert qu'à rétrécir le type

  const nombre = resultats.length;
  const total = vue.lots.length;
  const visibles = resultats.slice(0, limite);
  const conditions = nombreDeConditions(filtre);
  const changer = (v: string) => garder({ arrivee, requete: v, limite: PAGE });
  const retoucher = (suivant: FiltreStock) => {
    changerFiltre(suivant);
    garder({ ...courant, limite: PAGE });
  };
  const changerStatut = (valeur: string) => {
    const suivant = { ...filtre };
    delete suivant.statut;
    retoucher(valeur === '' ? suivant : { ...suivant, statut: valeur });
  };
  // La puce ou le bouton disparaît : le focus ne doit pas se perdre.
  const retirer = (suivant: FiltreStock) => {
    retoucher(suivant);
    choixStatut.current?.focus();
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
            ref={champRecherche}
            type="search"
            role="searchbox"
            aria-label="Rechercher un lot"
            placeholder="Lot, espèce, site, client, année…"
            value={requete}
            onChange={(e) => changer(e.target.value)}
          />
        </label>
        <div className="stock-filtres">
          <select
            ref={choixStatut}
            className="puce-statut"
            aria-label="Filtrer par statut"
            value={filtre.statut ?? ''}
            onChange={(e) => changerStatut(e.target.value)}
          >
            <option value="">Statut : tous</option>
            {STATUTS_FILTRE.map((st) => (
              <option key={st} value={st}>
                {`Statut : ${st}`}
              </option>
            ))}
          </select>
          <PucesFiltre
            filtre={filtre}
            onChange={retirer}
            effacerTout={conditions >= 2 && nombre > 0}
          />
        </div>
        <p className="doux compteur-resultats" role="status" aria-live="polite">
          {conditions > 0
            ? `${pluriel(nombre, 'lot')} sur ${formaterNombre(total)}`
            : pluriel(nombre, 'lot')}
        </p>
        {nombre === 0 ? (
          <StockVide
            requete={requete.trim()}
            filtre={filtre}
            onToutEffacer={() => {
              changer('');
              changerFiltre(FILTRE_VIDE);
              // Le bouton disparaît avec le message.
              champRecherche.current?.focus();
            }}
            onEffacerFiltre={() => retirer(FILTRE_VIDE)}
          />
        ) : (
          <>
            <ListeLots lots={visibles} onOuvrir={ouvrirLot} />
            {nombre > limite ? (
              <button
                type="button"
                className="btn btn-discret"
                onClick={() => garder({ ...courant, limite: limite + PAGE })}
              >
                Afficher plus
              </button>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
