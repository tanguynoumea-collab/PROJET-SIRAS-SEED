import { useMemo } from 'react';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { construireFicheLot } from '../../domaine/fiche/ficheLot';
import { MESSAGE_FORMAT_ANCIEN } from '../../domaine/xlsx/erreurs';
import { baseStore, useEtatBase } from '../../store/baseStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { BoutonRelire } from '../reglages/BoutonRelire';
import { BlocMouvements, BlocTests } from './BlocsFicheLot';
import { EtiquetteLot } from './EtiquetteLot';
import { MenuAutresActions } from './MenuAutresActions';
import { PastilleStatut } from './PastilleStatut';
import { PhotoLot } from './PhotoLot';

export function FicheLotVue({ ligne }: { ligne: number }) {
  const etat = useEtatBase();
  const baseARelire = baseStore((s) => s.baseARelire);
  const fermerLot = useUiStore((s) => s.fermerLot);
  const ouvrirSortie = useUiStore((s) => s.ouvrirSortie);
  const vue = etat.statut === 'pret' ? etat.vue : null;
  const classeurV2 = etat.statut === 'pret' ? etat.base.classeurV2 : null;
  const fiche = useMemo(
    () => (vue && classeurV2 ? construireFicheLot(vue, classeurV2.listes, ligne) : null),
    [vue, classeurV2, ligne],
  );

  const retour = (
    <button type="button" className="btn btn-discret" onClick={fermerLot}>
      <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
      Retour à la liste
    </button>
  );

  // Base encore au format 1 pendant la transition (D-09).
  if (etat.statut === 'pret' && !vue) {
    return (
      <article className="carte fiche">
        <p>{MESSAGE_FORMAT_ANCIEN}</p>
        {retour}
      </article>
    );
  }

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

  const permission = sortiesStore.getState().permission();
  const negatif = fiche.controles.find((c) => c.code === 'restant_negatif');
  const aTrier = fiche.statut === 'À trier';
  const secondaire = [
    fiche.masseBruteTexte !== null ? `Masse brute ${fiche.masseBruteTexte}` : null,
    !aTrier && fiche.masseTrieeTexte !== null ? `masse triée ${fiche.masseTrieeTexte}` : null,
    fiche.grainesTexte,
  ].filter((x): x is string => x !== null);

  return (
    <article className="carte fiche" aria-label={`Fiche du lot ${fiche.etiquette.numeroGroupe}`}>
      {retour}
      <EtiquetteLot
        code={fiche.etiquette.code}
        numeroGroupe={fiche.etiquette.numeroGroupe}
        espece={fiche.etiquette.espece}
        site={fiche.etiquette.lieu}
        dateReception={fiche.etiquette.dateReception}
        masseTriee={null}
        tampon={fiche.etiquette.tampon}
        famille={fiche.etiquette.famille}
      />

      <section className="fiche-bloc" aria-label="Stock">
        <p>
          <PastilleStatut statut={fiche.statut} />
        </p>
        <p className="doux">Stock restant (trié)</p>
        <p className="donnees fiche-grand">{fiche.restantTexte ?? '—'}</p>
        <p className="donnees">
          {secondaire.join(' · ')}
          {aTrier ? (
            <>
              {secondaire.length > 0 ? ' · ' : ''}Masse triée{' '}
              <PastilleStatut statut="À trier" libelle="pas encore trié" />
            </>
          ) : null}
        </p>
        {fiche.sortiBrutTexte !== null ? <p className="doux">{fiche.sortiBrutTexte}</p> : null}
        {negatif ? (
          <p className="fiche-a-verifier">
            <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
            {negatif.libelle}
          </p>
        ) : null}
      </section>

      <div className="fiche-bloc fiche-actions">
        {fiche.actionPrincipale === 'enregistrer_sortie' ? (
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
        ) : null}
        <MenuAutresActions ligne={fiche.ligne} actions={fiche.autresActions} />
        {fiche.texteSansAction !== null ? <p className="doux">{fiche.texteSansAction}</p> : null}
      </div>

      <BlocMouvements lignes={fiche.mouvements} />
      <BlocTests lignes={fiche.tests} />

      <details className="fiche-bloc" open={fiche.controles.length > 0}>
        <summary>Contrôles ({fiche.controles.length})</summary>
        {fiche.controles.length === 0 ? (
          <p className="doux">Aucun contrôle signalé.</p>
        ) : (
          <ul className="fiche-controles">
            {fiche.controles.map((c, i) => (
              <li key={`${c.code}-${i}`}>
                <strong>{c.libelle}</strong>
                <span className="doux"> {c.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </details>

      <details className="fiche-bloc">
        <summary>Fiche d'origine</summary>
        <PhotoLot key={fiche.ligne} cle={fiche.identifiant} />
      </details>
    </article>
  );
}
