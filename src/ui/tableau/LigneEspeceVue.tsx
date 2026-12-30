// Une espèce : son nom, sa planche (qui ouvre le Stock), ses grammes et ce qu'ils promettent.
import { serieVersDateUtc } from '../../domaine/dates/serie';
import type { FiltreStock } from '../../domaine/stock/filtreStock';
import type { LigneEspece, Plants } from '../../domaine/stock/syntheseTypes';
import { formaterEstimation, formaterGrammes, formaterNombre, pluriel } from '../formats';
import { PlancheSachets } from './PlancheSachets';

interface Props {
  ligne: LigneEspece;
  onOuvrirStock: (filtre: FiltreStock) => void;
}

// En UTC : sinon le 1er du mois peut reculer d'un mois selon le poste.
const moisEtAnnee = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function textePlants(plants: Plants): string {
  if (!plants.calculable) return 'Plants non calculables : aucun lot à la fois compté et testé';
  const couverture = `calculée sur ${pluriel(plants.lotsCalcules, 'lot')} sur ${formaterNombre(plants.lotsDisponibles)}`;
  const anciennete =
    plants.plusAncienTest === null
      ? ''
      : `, test le plus ancien : ${moisEtAnnee.format(serieVersDateUtc(plants.plusAncienTest))}`;
  return `≈ ${formaterEstimation(plants.nombre)} ${plants.nombre >= 2 ? 'plants' : 'plant'}, estimation haute, ${couverture}${anciennete}`;
}

function nomPlanche(ligne: LigneEspece): string {
  const etats = [
    ligne.disponibles > 0 ? pluriel(ligne.disponibles, 'disponible') : null,
    ligne.aTrier > 0 ? `${formaterNombre(ligne.aTrier)} à trier` : null,
    ligne.masseInconnue > 0 ? `${formaterNombre(ligne.masseInconnue)} de masse inconnue` : null,
  ].filter((e) => e !== null);
  const lots = ligne.lots === 1 ? 'le lot' : `les ${pluriel(ligne.lots, 'lot')}`;
  return `Voir ${lots} de ${ligne.espece} : ${etats.join(', ')}`;
}

export function LigneEspeceVue({ ligne, onOuvrirStock }: Props) {
  return (
    <div className="espece">
      {/* Texte simple : le seul endroit à changer quand le nom ouvrira la fiche de l'espèce. */}
      <span className="espece-nom">{ligne.espece}</span>
      {ligne.lots > 0 && (
        <button
          type="button"
          className="espece-planche"
          aria-label={nomPlanche(ligne)}
          onClick={() => onOuvrirStock(ligne.visuel.filtre)}
        >
          <PlancheSachets
            disponibles={ligne.disponibles}
            aTrier={ligne.aTrier}
            masseInconnue={ligne.masseInconnue}
          />
        </button>
      )}
      <span className="espece-grammes donnees">
        {ligne.trieG === null ? '—' : formaterGrammes(ligne.trieG)}
        {ligne.brutG !== null && ligne.brutG > 0 && (
          <small>+ {formaterGrammes(ligne.brutG)} brut</small>
        )}
      </span>
      <span className="espece-detail doux">
        {ligne.lots === 0 ? (
          'Aucun lot en stock'
        ) : (
          <>
            <b>{pluriel(ligne.lots, 'lot')}</b> · {textePlants(ligne.plants)}
          </>
        )}
      </span>
    </div>
  );
}
