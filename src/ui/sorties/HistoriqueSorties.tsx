import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, TriangleAlert } from 'lucide-react';
import { formaterDate } from '../../domaine/dates/formater';
import { marquerAnnulationsMouvements } from '../../domaine/mouvements/annulation';
import type { MouvementV2 } from '../../domaine/modele/typesV2';
import { useRaisonSortie } from '../../store/attente';
import { useEtatBase } from '../../store/baseStore';
import { useSorties } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { BoutonAnnulerSortie, ID_RAISON_ANNULATION } from './BoutonAnnulerSortie';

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
  const raisonSortie = useRaisonSortie();
  const enCours = useSorties((s) => s.enregistrementEnCours !== null);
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
          {raisonSortie !== null && !enCours ? (
            <p id={ID_RAISON_ANNULATION} className="doux">
              {raisonSortie}
            </p>
          ) : null}
          <div className="fiche-defile mouvements">
            {/* Rôles écrits : en cartes, la mise en page retire au tableau ses rôles d'origine. */}
            <table className="table-diag" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">
                    Date
                  </th>
                  <th scope="col" role="columnheader">
                    Lot
                  </th>
                  <th scope="col" role="columnheader">
                    Mouvement
                  </th>
                  <th scope="col" role="columnheader">
                    Masse
                  </th>
                  <th scope="col" role="columnheader">
                    Destination
                  </th>
                  <th scope="col" role="columnheader">
                    Remarque
                  </th>
                  <th scope="col" role="columnheader">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {tries.slice(0, visibles).map(({ mouvement: m, lot }) => {
                  const e = etats.get(m.ligne);
                  return (
                    <tr key={m.ligne} role="row">
                      <td role="cell" className="mvt-date">
                        {formaterDate(m.date) ?? ''}
                      </td>
                      <td role="cell" className="mvt-lot donnees">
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
                      <td role="cell" className="mvt-type">
                        <span className="sortie-type-mouvement">
                          <Icone m={m} />
                          {majuscule(m.typeMouvement ?? '')}
                        </span>
                      </td>
                      <td role="cell" className="mvt-masse donnees">
                        {m.masseG === null ? '' : masseSignee(m.masseG)}
                        {(m.porteSur ?? 'trié').toLowerCase() === 'brut' ? ' (brut)' : ''}
                      </td>
                      <td role="cell" className="mvt-destination" data-libelle="Destination">
                        {m.destination ?? ''}
                      </td>
                      <td role="cell" className="mvt-remarque" data-libelle="Remarque">
                        {m.remarques ?? ''}
                      </td>
                      <td role="cell" className="mvt-action">
                        {e === 'annulable' && lot !== null ? (
                          <BoutonAnnulerSortie mouvement={m} />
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
