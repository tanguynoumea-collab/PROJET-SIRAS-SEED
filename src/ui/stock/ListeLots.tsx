import { Info } from 'lucide-react';
import type { LigneLot } from '../../domaine/recherche/indexer';
import { formaterDate } from '../../domaine/fiche/construireFiche';

interface Props {
  lots: readonly LigneLot[];
  onOuvrir: (ligne: number) => void;
}

export function ListeLots({ lots, onOuvrir }: Props) {
  return (
    <ul className="liste-lots">
      {lots.map((l) => (
        <li key={l.ligne}>
          <button type="button" className="lot-ligne" onClick={() => onOuvrir(l.ligne)}>
            <span className="lot-haut">
              <span className="donnees lot-numero">
                {l.code != null ? `${l.code} · ` : ''}
                {l.numeroGroupe}
              </span>
              <span className="lot-espece">{l.espece ?? 'Espèce non renseignée'}</span>
              <span
                className={
                  l.statut.type === 'inconnu'
                    ? 'donnees lot-stock lot-stock-doux'
                    : 'donnees lot-stock'
                }
              >
                {l.statut.type === 'inconnu' ? (
                  <Info size={16} strokeWidth={1.75} aria-hidden="true" />
                ) : null}
                {l.libelleStock}
              </span>
            </span>
            <span className="lot-bas doux">
              <span className="lot-site">{l.site ?? ''}</span>
              <span className="lot-client">{l.client ?? ''}</span>
              <span className="donnees lot-date">{formaterDate(l.dateReception) ?? ''}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
