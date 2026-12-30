// « Relire la base » : dit que la relecture est en cours, puis son résultat ou son échec. Une seule
// façon de faire (10.1 D-07) ; un panneau peut fournir la relecture de son store.
import { useState } from 'react';
import { MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from '../../base/erreurs';
import { baseStore } from '../../store/baseStore';
import type { ResultatRelecture } from '../../store/baseStore';
import { pluriel } from '../formats';

type Relecture =
  | { nom: 'repos' }
  | { nom: 'encours' }
  | { nom: 'ok'; lots: number | null }
  | { nom: 'repli' }
  | { nom: 'echec' }
  | { nom: 'perimee' };

const relireLaBase = (): Promise<ResultatRelecture> => baseStore.getState().relire();

interface Props {
  relire?: () => Promise<ResultatRelecture>;
}

export function BoutonRelire({ relire = relireLaBase }: Props = {}) {
  const [etat, setEtat] = useState<Relecture>({ nom: 'repos' });
  const ecritureEnCours = baseStore((s) => s.ecritureEnCours);

  async function lancer() {
    setEtat({ nom: 'encours' });
    const r = await relire();
    if (r !== 'ok') setEtat({ nom: r });
    else {
      const e = baseStore.getState().etat;
      setEtat({
        nom: 'ok',
        lots: e.statut === 'pret' ? e.vue.lots.length : null,
      });
    }
  }

  if (etat.nom === 'ok') {
    return (
      <p role="status">
        {etat.lots === null ? 'Base relue.' : `Base relue : ${pluriel(etat.lots, 'lot')}.`}
      </p>
    );
  }
  return (
    <>
      {etat.nom === 'encours' && <p role="status">Relecture de votre base…</p>}
      {etat.nom === 'repli' && <p role="alert">{MESSAGE_BASE_EN_REPLI}</p>}
      {etat.nom === 'echec' && <p role="alert">{MESSAGES_DEPOT.injoignable}</p>}
      {etat.nom === 'perimee' && (
        <p role="status">Un enregistrement est passé pendant la relecture : relisez la base.</p>
      )}
      <button
        type="button"
        className="btn"
        disabled={etat.nom === 'encours' || ecritureEnCours !== null}
        onClick={() => void lancer()}
      >
        Relire la base
      </button>
    </>
  );
}
