// Carte « Stock par espèce » : la réponse à « qu'est-ce que j'ai ? », un sachet par lot.
import { Search } from 'lucide-react';
import { useId } from 'react';
import { normaliserTexte } from '../../domaine/recherche/normaliser';
import type { FiltreStock } from '../../domaine/stock/filtreStock';
import type { LigneEspece, StockParEspece } from '../../domaine/stock/syntheseTypes';
import { pluriel } from '../formats';
import { useEtatGarde } from '../navigation/memoireEcrans';
import { LigneEspeceVue } from './LigneEspeceVue';
import { ListeProgressive } from './ListeProgressive';
import { LegendeSachets } from './PlancheSachets';
import './stockParEspece.css';

interface Props {
  stock: StockParEspece;
  onOuvrirStock: (filtre: FiltreStock) => void;
  onOuvrirEspece: (ligne: number) => void;
}

const PAGE = 10;

/** Lignes montrées par chacune des trois listes. */
const PREMIERES = { trouvees: PAGE, avecDisponible: PAGE, sansDisponible: PAGE };

interface Garde {
  saisie: string;
  repliOuvert: boolean;
  limites: typeof PREMIERES;
}

const NEUF: Garde = { saisie: '', repliOuvert: false, limites: PREMIERES };

/** Nom ou code, parmi toutes les espèces ; les plus fournies d'abord. */
function chercher(toutes: readonly LigneEspece[], requete: string): LigneEspece[] {
  return toutes
    .filter(
      (l) =>
        normaliserTexte(l.espece).includes(requete) ||
        (l.code !== null && normaliserTexte(l.code).includes(requete)),
    )
    .sort((a, b) => b.lots - a.lots || a.espece.localeCompare(b.espece, 'fr'));
}

export function StockParEspeceCarte({ stock, onOuvrirStock, onOuvrirEspece }: Props) {
  const id = useId();
  const [garde, garder] = useEtatGarde('tableau.especes', NEUF);
  const { saisie, repliOuvert, limites } = garde;
  // Une nouvelle recherche repart de dix lignes.
  const chercherSaisie = (valeur: string) =>
    garder({ saisie: valeur, repliOuvert, limites: PREMIERES });
  const requete = normaliserTexte(saisie);
  const trouvees = requete === '' ? null : chercher(stock.toutes, requete);
  const { avecDisponible, sansDisponible, horsListe, lotsEnStock } = stock;

  const liste = (nom: keyof typeof PREMIERES, lignes: readonly LigneEspece[]) => (
    <ListeProgressive
      limite={limites[nom]}
      onLimite={(n) => garder({ ...garde, limites: { ...limites, [nom]: n } })}
      className="especes-liste"
      elements={lignes}
      cle={(l) => l.cle}
      rendu={(l) => (
        <LigneEspeceVue ligne={l} onOuvrirStock={onOuvrirStock} onOuvrirEspece={onOuvrirEspece} />
      )}
    />
  );

  return (
    <section className="carte tableau-carte stock-espece" aria-labelledby={`${id}-titre`}>
      <div className="stock-espece-tete">
        <h3 id={`${id}-titre`}>Stock par espèce</h3>
        <span className="doux">
          {pluriel(avecDisponible.length, 'espèce')} avec un lot disponible
        </span>
      </div>
      <label className="champ-recherche">
        <Search size={18} strokeWidth={1.75} aria-hidden="true" />
        <input
          type="search"
          aria-label="Trouver une espèce"
          placeholder="Trouver une espèce…"
          value={saisie}
          onChange={(e) => chercherSaisie(e.target.value)}
        />
      </label>
      {lotsEnStock > 0 && <LegendeSachets />}

      {trouvees !== null ? (
        trouvees.length > 0 ? (
          liste('trouvees', trouvees)
        ) : (
          <div className="stock-espece-vide">
            <p>Aucune espèce pour &quot;{saisie.trim()}&quot;</p>
            <button type="button" className="btn btn-discret" onClick={() => chercherSaisie('')}>
              Effacer la recherche
            </button>
          </div>
        )
      ) : lotsEnStock === 0 ? (
        <p className="doux">Aucun lot en stock</p>
      ) : (
        <>
          {avecDisponible.length > 0 ? (
            liste('avecDisponible', avecDisponible)
          ) : (
            <p className="doux">Aucun lot disponible pour l’instant</p>
          )}
          {sansDisponible.length > 0 && (
            <>
              <button
                type="button"
                className="stock-espece-pied"
                aria-expanded={repliOuvert}
                aria-controls={`${id}-repli`}
                onClick={() => garder({ ...garde, repliOuvert: !repliOuvert })}
              >
                {pluriel(sansDisponible.length, 'espèce')} sans lot disponible (à trier ou masse
                inconnue)
              </button>
              <div id={`${id}-repli`} hidden={!repliOuvert}>
                {repliOuvert && liste('sansDisponible', sansDisponible)}
              </div>
            </>
          )}
          {horsListe.nombre > 0 && (
            <button
              type="button"
              className="stock-espece-pied"
              onClick={() => onOuvrirStock(horsListe.filtre)}
            >
              {pluriel(horsListe.nombre, 'lot')} dont l’espèce n’est pas dans la liste
            </button>
          )}
        </>
      )}
    </section>
  );
}
