// « Relire la base » : proposé après une restauration ou un retour de version à l'issue inconnue (D-05, 04.2).
import { useState } from 'react';
import { MESSAGE_BASE_EN_REPLI, MESSAGES_DEPOT } from '../../base/erreurs';
import { baseStore } from '../../store/baseStore';

type Relecture =
  | { nom: 'repos' }
  | { nom: 'encours' }
  | { nom: 'ok'; lots: number | null }
  | { nom: 'repli' }
  | { nom: 'echec' };

const nombre = (n: number, singulier: string): string =>
  `${new Intl.NumberFormat('fr-FR').format(n)} ${singulier}${n > 1 ? 's' : ''}`;

export function BoutonRelire() {
  const [etat, setEtat] = useState<Relecture>({ nom: 'repos' });
  const ecritureEnCours = baseStore((s) => s.ecritureEnCours);

  async function relire() {
    setEtat({ nom: 'encours' });
    const r = await baseStore.getState().relire();
    if (r === 'repli') setEtat({ nom: 'repli' });
    else if (r === 'echec') setEtat({ nom: 'echec' });
    else {
      const e = baseStore.getState().etat;
      setEtat({
        nom: 'ok',
        lots:
          e.statut === 'pret' ? (e.base.classeurV2?.lots.length ?? e.index.lignes.length) : null,
      });
    }
  }

  if (etat.nom === 'ok') {
    return (
      <p role="status">
        {etat.lots === null ? 'Base relue.' : `Base relue : ${nombre(etat.lots, 'lot')}.`}
      </p>
    );
  }
  return (
    <>
      {etat.nom === 'encours' && <p role="status">Relecture de votre base…</p>}
      {etat.nom === 'repli' && <p role="alert">{MESSAGE_BASE_EN_REPLI}</p>}
      {etat.nom === 'echec' && <p role="alert">{MESSAGES_DEPOT.injoignable}</p>}
      <button
        type="button"
        className="btn"
        disabled={etat.nom === 'encours' || ecritureEnCours !== null}
        onClick={() => void relire()}
      >
        Relire la base
      </button>
    </>
  );
}
