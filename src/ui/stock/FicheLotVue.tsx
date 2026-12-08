import { useMemo } from 'react';
import { AlertTriangle, ArrowLeft, Info } from 'lucide-react';
import { construireFiche } from '../../domaine/fiche/construireFiche';
import { MESSAGES_SORTIE } from '../../domaine/sorties/controlerSortie';
import { baseStore, useEtatBase } from '../../store/baseStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { BoutonRelire } from '../reglages/BoutonRelire';
import { BoutonAnnulerSortie } from '../sorties/BoutonAnnulerSortie';
import { EtiquetteLot } from './EtiquetteLot';
import { PhotoLot } from './PhotoLot';

const entier = (n: number): string => new Intl.NumberFormat('fr-FR').format(Math.round(n));
const decimal = (n: number): string =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);
const RENSEIGNE = (v: string | null): string => v ?? 'Non renseigné';

export function FicheLotVue({ ligne }: { ligne: number }) {
  const etat = useEtatBase();
  const baseARelire = baseStore((s) => s.baseARelire);
  const fermerLot = useUiStore((s) => s.fermerLot);
  const ouvrirSortie = useUiStore((s) => s.ouvrirSortie);
  const fiche = useMemo(
    () =>
      etat.statut === 'pret'
        ? construireFiche(etat.base.classeur, etat.index, ligne, etat.anomalies)
        : null,
    [etat, ligne],
  );

  const retour = (
    <button type="button" className="btn btn-discret" onClick={fermerLot}>
      <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
      Retour à la liste
    </button>
  );

  if (fiche === null) {
    // 04.5 D-05 : « n'existe plus » seulement sur une base à jour ; sinon le lot vient peut-être d'être écrit.
    if (etat.statut !== 'pret' || baseARelire || etat.base.repli) {
      return (
        <article className="carte fiche">
          <p>Ce lot n'apparaît pas dans la base affichée. Relisez la base.</p>
          <BoutonRelire />
          {retour}
        </article>
      );
    }
    return (
      <article className="carte fiche">
        <p>Ce lot n'existe plus dans votre base.</p>
        {retour}
      </article>
    );
  }

  const { stock, qualite } = fiche;
  const permission = sortiesStore.getState().permission();
  return (
    <article className="carte fiche" aria-label={`Fiche du lot ${fiche.etiquette.numeroGroupe}`}>
      {retour}
      <EtiquetteLot {...fiche.etiquette} />

      {fiche.numeroEnDouble ? (
        <p className="bandeau-base bandeau-base-attention">
          <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
          Ce numéro est porté par {fiche.numeroEnDouble.nombre} lots : les sorties listées sont
          communes aux {fiche.numeroEnDouble.nombre}, le stock restant est à vérifier.
        </p>
      ) : null}

      <section className="fiche-bloc" aria-label="Stock">
        {stock.type === 'connu' ? (
          <>
            <p className="doux">Stock restant</p>
            <p className="donnees fiche-grand">{fiche.libelleStock}</p>
          </>
        ) : (
          <p className="fiche-stock-doux">
            <Info size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="fiche-grand-doux">{fiche.libelleStock}</span>
          </p>
        )}
        {fiche.motifStock != null ? (
          <p className={fiche.aVerifierNegatif ? 'fiche-a-verifier' : 'doux'}>
            {fiche.aVerifierNegatif ? (
              <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : null}
            {fiche.motifStock}
          </p>
        ) : null}
        {fiche.grainesDisponibles != null ? (
          <p className="donnees">≈ {entier(fiche.grainesDisponibles)} graines</p>
        ) : null}
      </section>

      <section className="fiche-bloc" aria-labelledby="fiche-sorties">
        <h3 id="fiche-sorties">Sorties ({fiche.sorties.length})</h3>
        {fiche.sorties.length === 0 ? (
          <p className="doux">Aucune sortie enregistrée pour ce lot.</p>
        ) : (
          <div className="fiche-defile">
            <table className="table-diag">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Poids (g)</th>
                  <th scope="col">Destination</th>
                  <th scope="col">Remarque</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {fiche.sorties.map((s) => (
                  <tr key={s.ligne}>
                    <td className="donnees">{s.date ?? ''}</td>
                    <td className="donnees">{s.poidsG != null ? decimal(s.poidsG) : ''}</td>
                    <td>{s.destination ?? ''}</td>
                    <td>{s.remarques ?? ''}</td>
                    <td>
                      {s.etat === 'annulable' ? (
                        <BoutonAnnulerSortie ligneSortie={s.ligne} />
                      ) : s.etat === 'annulee' ? (
                        <span className="doux">Annulée</span>
                      ) : s.etat === 'rectification' ? (
                        <span className="doux">Rectification</span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="donnees">Total sorti : {decimal(fiche.totalSortiG)} g</p>
          </div>
        )}
      </section>

      <section className="fiche-bloc" aria-labelledby="fiche-qualite">
        <h3 id="fiche-qualite">Qualité</h3>
        <dl className="fiche-qualite">
          <dt>Date de comptage</dt>
          <dd className="donnees">
            {qualite.jamaisCompte ? 'Jamais compté' : RENSEIGNE(qualite.dateComptage)}
          </dd>
          <dt>Graines par gramme</dt>
          <dd className="donnees">
            {qualite.grainesParGramme != null ? decimal(qualite.grainesParGramme) : 'Non renseigné'}
          </dd>
          <dt>Mise en germination</dt>
          <dd className="donnees">{RENSEIGNE(qualite.dateGermination)}</dd>
          <dt>Taux de germination</dt>
          <dd className="donnees">
            {qualite.tauxGerminationPct != null
              ? `${decimal(qualite.tauxGerminationPct)} %`
              : 'Non renseigné'}
          </dd>
        </dl>
      </section>

      <section className="fiche-bloc" aria-labelledby="fiche-controles">
        <h3 id="fiche-controles">Contrôles</h3>
        {fiche.controles.length === 0 ? (
          <p className="doux">Aucun contrôle signalé.</p>
        ) : (
          <ul className="fiche-controles">
            {fiche.controles.map((c, i) => (
              <li key={`${c.categorie}-${i}`}>
                <strong>{c.libelle}</strong>
                <span className="doux"> {c.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="fiche-bloc" aria-labelledby="fiche-photo">
        <h3 id="fiche-photo">Fiche d'origine</h3>
        <PhotoLot key={fiche.ligne} numeroLot={fiche.lot.numeroLot} />
      </section>

      <div className="fiche-bloc">
        {fiche.numeroEnDouble ? (
          <p className="doux">{MESSAGES_SORTIE.lotEnDouble}</p>
        ) : (
          <>
            <button
              type="button"
              className="btn"
              disabled={!permission.permis}
              title={permission.raison ?? undefined}
              onClick={() => ouvrirSortie(fiche.ligne)}
            >
              Enregistrer une sortie
            </button>
            {!permission.permis ? <p className="doux">{permission.raison}</p> : null}
          </>
        )}
      </div>
    </article>
  );
}
