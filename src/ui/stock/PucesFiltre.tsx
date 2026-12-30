// Puces du filtre du Stock (D-18) : une par condition venue d'un visuel, chacune effaçable.
// Le statut n'en a pas : il reste dans le choix de statut.
import { X } from 'lucide-react';
import { FILTRE_VIDE, type CritereStock, type FiltreStock } from '../../domaine/stock/filtreStock';

export interface PuceFiltre {
  cle: 'espece' | 'enStock' | 'critere';
  /** Libellé entier, repris par le nom accessible du bouton. */
  texte: string;
  /** Présent pour l'espèce : le nom s'affiche en italique. */
  espece?: string;
}

const CRITERES: Record<Exclude<CritereStock['type'], 'annee'>, string> = {
  jamais_compte: 'Jamais comptés',
  jamais_teste: 'Jamais testés',
  test_ancien: 'Testés il y a plus de 12 mois',
  test_sans_date: 'Test sans date',
  duree_depassee: 'Durée de conservation dépassée',
  hors_liste: 'Espèce hors liste',
};

function libelleCritere(c: CritereStock): string {
  if (c.type !== 'annee') return CRITERES[c.type];
  return c.annee === null ? 'Sans date de réception' : `Reçus en ${c.annee}`;
}

export function libellesFiltre({ espece, enStock, critere }: FiltreStock): PuceFiltre[] {
  const puces: PuceFiltre[] = [];
  if (espece !== undefined) puces.push({ cle: 'espece', texte: `Espèce : ${espece}`, espece });
  if (enStock !== undefined) puces.push({ cle: 'enStock', texte: 'Encore en stock' });
  if (critere !== undefined) puces.push({ cle: 'critere', texte: libelleCritere(critere) });
  return puces;
}

interface Props {
  filtre: FiltreStock;
  onChange: (filtre: FiltreStock) => void;
  /** Montrer « Effacer les filtres ». */
  effacerTout: boolean;
}

export function PucesFiltre({ filtre, onChange, effacerTout }: Props) {
  const puces = libellesFiltre(filtre);
  if (puces.length === 0 && !effacerTout) return null;
  const retirer = (cle: PuceFiltre['cle']) => {
    const suivant = { ...filtre };
    delete suivant[cle];
    onChange(suivant);
  };

  return (
    <div className="puces-filtre">
      {puces.map((p) => (
        <button
          key={p.cle}
          type="button"
          className="puce-filtre"
          aria-label={`Retirer le filtre ${p.texte}`}
          onClick={() => retirer(p.cle)}
        >
          <span>
            {p.espece === undefined ? (
              p.texte
            ) : (
              <>
                Espèce : <em>{p.espece}</em>
              </>
            )}
          </span>
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      ))}
      {effacerTout ? (
        <button type="button" className="btn btn-discret" onClick={() => onChange(FILTRE_VIDE)}>
          Effacer les filtres
        </button>
      ) : null}
    </div>
  );
}
