import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, TriangleAlert } from 'lucide-react';
import { formaterDate } from '../../domaine/dates/formater';
import { marquerAnnulationsMouvements } from '../../domaine/mouvements/annulation';
import type { MouvementV2 } from '../../domaine/modele/typesV2';
import { useEtatBase } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { BoutonAnnulerSortie } from './BoutonAnnulerSortie';

const PAS = 20;
const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const majuscule = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** Masse signée : « − 250 g » pour une sortie, « + 92 g » pour une masse négative (ajustement, annulation). */
const masseSignee = (m: number): string => `${m < 0 ? '+' : '−'} ${nombre.format(Math.abs(m))} g`;

function Icone({ m }: { m: MouvementV2 }) {
  const props = { size: 16, strokeWidth: 1.75, 'aria-hidden': true as const };
  if ((m.typeMouvement ?? '').toLowerCase() === "ajustement d'inventaire") {
    return <ArrowLeftRight {...props} />;
  }
  if ((m.masseG ?? 0) < 0) return <ArrowDownLeft {...props} />;
  return <ArrowUpRight {...props} />;
}

export function HistoriqueSorties({ onNouvelleSortie }: { onNouvelleSortie: () => void }) {
  const etat = useEtatBase();
  const ouvrirLot = useUiStore((s) => s.ouvrirLot);
  const [visibles, setVisibles] = useState(PAS);
  const classeur = etat.statut === 'pret' ? etat.base.classeurV2 : undefined;
  const vue = etat.statut === 'pret' ? etat.vue : null;
  const etats = useMemo(
    () => (classeur ? marquerAnnulationsMouvements(classeur.mouvements) : null),
    [classeur],
  );
  const tries = useMemo(
    () => (vue ? [...vue.mouvements].sort((a, b) => b.mouvement.ligne - a.mouvement.ligne) : []),
    [vue],
  );
  if (!vue || !etats) return null;

  return (
    <section className="carte" aria-labelledby="titre-derniers-mouvements">
      <h3 id="titre-derniers-mouvements">Derniers mouvements</h3>
      {tries.length === 0 ? (
        <>
          <p>Aucun mouvement enregistré.</p>
          <button type="button" className="btn" onClick={onNouvelleSortie}>
            Nouveau mouvement
          </button>
        </>
      ) : (
        <>
          <div className="fiche-defile">
            <table className="table-diag">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Lot</th>
                  <th scope="col">Mouvement</th>
                  <th scope="col">Masse</th>
                  <th scope="col">Destination</th>
                  <th scope="col">Remarque</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {tries.slice(0, visibles).map(({ mouvement: m, lot }) => {
                  const e = etats.get(m.ligne);
                  return (
                    <tr key={m.ligne}>
                      <td>{formaterDate(m.date) ?? ''}</td>
                      <td className="donnees">
                        {lot === null ? (
                          <span className="sortie-non-rattache">
                            <TriangleAlert size={16} strokeWidth={1.75} aria-hidden="true" />
                            Mouvement historique non rattaché
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="lien-bouton"
                            onClick={() => ouvrirLot(lot.ligne)}
                          >
                            {lot.lot.identifiant}
                          </button>
                        )}
                      </td>
                      <td>
                        <span className="sortie-type-mouvement">
                          <Icone m={m} />
                          {majuscule(m.typeMouvement ?? '')}
                        </span>
                      </td>
                      <td className="donnees">
                        {m.masseG === null ? '' : masseSignee(m.masseG)}
                        {(m.porteSur ?? 'trié').toLowerCase() === 'brut' ? ' (brut)' : ''}
                      </td>
                      <td>{m.destination ?? ''}</td>
                      <td>{m.remarques ?? ''}</td>
                      <td>
                        {e === 'annulable' && lot !== null ? (
                          <BoutonAnnulerSortie ligneMouvement={m.ligne} />
                        ) : e === 'annulee' ? (
                          <span className="sortie-etat">Annulée</span>
                        ) : e === 'rectification' ? (
                          <span className="sortie-etat">Annulation</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {tries.length > visibles ? (
            <button
              type="button"
              className="btn btn-secondaire"
              onClick={() => setVisibles((v) => v + PAS)}
            >
              Afficher plus
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
