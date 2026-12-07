import { useMemo, useState } from 'react';
import { formaterDate } from '../../domaine/fiche/construireFiche';
import { marquerAnnulations } from '../../domaine/sorties/rectification';
import { useEtatBase } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { BoutonAnnulerSortie } from './BoutonAnnulerSortie';

const PAS = 20;
const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

export function HistoriqueSorties({ onNouvelleSortie }: { onNouvelleSortie: () => void }) {
  const etat = useEtatBase();
  const ouvrirLot = useUiStore((s) => s.ouvrirLot);
  const [visibles, setVisibles] = useState(PAS);
  const sorties = etat.statut === 'pret' ? etat.base.classeur.sorties : null;
  const etats = useMemo(() => (sorties === null ? null : marquerAnnulations(sorties)), [sorties]);
  const triees = useMemo(
    () => (sorties === null ? [] : [...sorties].sort((a, b) => b.ligne - a.ligne)),
    [sorties],
  );
  if (etat.statut !== 'pret' || etats === null) return null;
  const index = etat.index;

  return (
    <section className="carte" aria-labelledby="titre-dernieres-sorties">
      <h3 id="titre-dernieres-sorties">Dernières sorties</h3>
      {triees.length === 0 ? (
        <>
          <p>Aucune sortie enregistrée</p>
          <button type="button" className="btn" onClick={onNouvelleSortie}>
            Nouvelle sortie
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
                  <th scope="col">Poids (g)</th>
                  <th scope="col">Destination</th>
                  <th scope="col">Remarque</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {triees.slice(0, visibles).map((s) => {
                  const e = etats.get(s.ligne);
                  const unique = index.occurrencesNumero.get(s.numeroLot) === 1;
                  const ligneDuLot = unique
                    ? index.lignes.find((l) => l.numeroLot === s.numeroLot)?.ligne
                    : undefined;
                  return (
                    <tr key={s.ligne}>
                      <td>{formaterDate(s.dateSortie) ?? ''}</td>
                      <td className="donnees">
                        {ligneDuLot !== undefined ? (
                          <button
                            type="button"
                            className="lien-bouton"
                            onClick={() => ouvrirLot(ligneDuLot)}
                          >
                            {s.numeroLot}
                          </button>
                        ) : (
                          s.numeroLot
                        )}
                      </td>
                      <td className="donnees">
                        {s.poidsFourniG == null ? '' : nombre.format(s.poidsFourniG)}
                      </td>
                      <td>{s.destination ?? ''}</td>
                      <td>{s.remarques ?? ''}</td>
                      <td>
                        {e === 'annulable' ? (
                          <BoutonAnnulerSortie ligneSortie={s.ligne} />
                        ) : e === 'annulee' ? (
                          <span className="sortie-etat">Annulée</span>
                        ) : e === 'rectification' ? (
                          <span className="sortie-etat">Rectification</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {triees.length > visibles ? (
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
