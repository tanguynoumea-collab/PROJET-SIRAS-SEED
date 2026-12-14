// Corps du geste « Annuler la clôture » : la date, puis la confirmation en deux temps.
import { ChampDate } from './champsGeste';
import type { PropsCorpsGeste } from './champsGeste';

export const TEXTE_CONFIRMATION_ANNULATION =
  "La clôture reste écrite : la date d'annulation est ajoutée et le lot reprend son statut calculé.";

export function GesteAnnulerCloture(props: PropsCorpsGeste & { confirmer: boolean }) {
  const { confirmer, problemes } = props;
  const conserves = problemes.find((p) => p.code === 'mouvements_conserves');
  return (
    <>
      <ChampDate libelle="Date" {...props} />
      {confirmer ? (
        <div role="status" className="geste-confirmation">
          <p>{TEXTE_CONFIRMATION_ANNULATION}</p>
          {conserves ? <p className="fiche-a-verifier">{conserves.message}</p> : null}
        </div>
      ) : null}
    </>
  );
}
