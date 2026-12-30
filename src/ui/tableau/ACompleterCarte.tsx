// Carte « À compléter » (ALR-02, ALR-03, D-12). Ton neutre : presque tous les lots y sont.
import type { FiltreStock } from '../../domaine/stock/filtreStock';
import type { ACompleter, Visuel } from '../../domaine/stock/syntheseTypes';
import { formaterNombre, pluriel } from '../formats';
import { Jauge } from './Jauge';
import './cartesDroite.css';

interface Props {
  valeur: ACompleter;
  onOuvrirStock: (filtre: FiltreStock) => void;
}

function Mesure({ libelle, part, total }: { libelle: string; part: number; total: number }) {
  return (
    <div className="ligne-carte">
      <span>{libelle}</span>
      <span className="donnees">
        {formaterNombre(part)} sur {formaterNombre(total)}
      </span>
      <Jauge rapport={total > 0 ? part / total : 0} ton="neutre" />
    </div>
  );
}

/** Rien à ouvrir à zéro : pas de lien. */
function Lien({
  visuel,
  un,
  plusieurs,
  onOuvrirStock,
}: { visuel: Visuel; un: string; plusieurs: string } & Pick<Props, 'onOuvrirStock'>) {
  if (visuel.nombre === 0) return null;
  return (
    <button type="button" className="lien-carte" onClick={() => onOuvrirStock(visuel.filtre)}>
      {pluriel(visuel.nombre, un, plusieurs)}
    </button>
  );
}

function Lots({ valeur, onOuvrirStock }: Props) {
  const { disponibles, jamaisComptes, jamaisTestes, testsAnciens, testsSansDate } = valeur;
  if (disponibles === 0) return <p>Aucun lot disponible</p>;
  const complet = [jamaisComptes, jamaisTestes, testsAnciens, testsSansDate].every(
    (v) => v.nombre === 0,
  );
  return (
    <>
      <Mesure libelle="Lots comptés" part={valeur.comptes} total={disponibles} />
      <Lien
        visuel={jamaisComptes}
        un="lot jamais compté"
        plusieurs="lots jamais comptés"
        onOuvrirStock={onOuvrirStock}
      />
      <Mesure libelle="Lots testés" part={valeur.testes} total={disponibles} />
      <Lien
        visuel={jamaisTestes}
        un="lot jamais testé"
        plusieurs="lots jamais testés"
        onOuvrirStock={onOuvrirStock}
      />
      <Lien
        visuel={testsAnciens}
        un="lot testé il y a plus de 12 mois"
        plusieurs="lots testés il y a plus de 12 mois"
        onOuvrirStock={onOuvrirStock}
      />
      <Lien
        visuel={testsSansDate}
        un="lot au test sans date"
        plusieurs="lots au test sans date"
        onOuvrirStock={onOuvrirStock}
      />
      {complet && <p>Tous les lots sont comptés et testés</p>}
    </>
  );
}

export function ACompleterCarte({ valeur, onOuvrirStock }: Props) {
  return (
    <section className="carte tableau-carte">
      <h3>À compléter</h3>
      <Lots valeur={valeur} onOuvrirStock={onOuvrirStock} />
      {valeur.especesEnStock > 0 && (
        <Mesure
          libelle="Fiches espèce renseignées"
          part={valeur.especesRenseignees}
          total={valeur.especesEnStock}
        />
      )}
    </section>
  );
}
