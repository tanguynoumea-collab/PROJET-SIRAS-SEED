// Réglage du niveau de lecture des fiches (D-04) : Standard ou Approfondie. Aucun nom de modèle.
import { useReception, receptionStore } from '../../store/receptionStore';
import type { NiveauLecture } from '../../plateforme/lireFiche';

export const MESSAGE_REGLAGE_NON_SAUVE =
  'Réglage non sauvegardé : il vaut pour cette visite seulement.';

export function ReglageLecture() {
  const niveau = useReception((s) => s.niveau);
  const complexe = useReception((s) => s.disponibilites.niveauComplexe);
  const nonSauve = useReception((s) => s.reglageNonSauvegarde);

  const choisir = (n: NiveauLecture): void => {
    void receptionStore.getState().changerNiveau(n);
  };

  return (
    <fieldset className="reglage-lecture">
      <legend>Lecture des fiches</legend>
      <label>
        <input
          type="radio"
          name="niveau-lecture"
          checked={niveau === 'default'}
          onChange={() => choisir('default')}
        />{' '}
        Standard
      </label>
      <label>
        <input
          type="radio"
          name="niveau-lecture"
          checked={niveau === 'complex'}
          disabled={!complexe.permis}
          aria-describedby={complexe.permis ? undefined : 'raison-niveau-complexe'}
          onChange={() => choisir('complex')}
        />{' '}
        Approfondie (plus lente, consomme plus de votre quota)
      </label>
      {!complexe.permis ? (
        <p id="raison-niveau-complexe" className="doux">
          {complexe.raison}
        </p>
      ) : null}
      {nonSauve ? <p role="status">{MESSAGE_REGLAGE_NON_SAUVE}</p> : null}
    </fieldset>
  );
}
